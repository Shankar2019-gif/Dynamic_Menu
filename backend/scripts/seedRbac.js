import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  BatchWriteCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { docClient, RBAC_TABLES } from '../config/dynamodb.js';
import { ensureRbacSchema } from '../config/rbacSchema.js';
import {
  buildStarterRolePermissionItems,
  LEGACY_ROLE_TO_RBAC_ROLE_ID,
  STARTER_MENUS,
  STARTER_PERMISSIONS,
  STARTER_ROLES,
} from '../data/rbacSeedData.js';
import { seedPrivilegedAccounts } from '../services/authService.js';
import { queryAllPages, scanAllPages } from '../utils/dynamo.js';

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function batchWriteItems(tableName, requests) {
  const BATCH_SIZE = 25;
  for (let i = 0; i < requests.length; i += BATCH_SIZE) {
    let pending = { [tableName]: requests.slice(i, i + BATCH_SIZE) };
    let attempt = 0;

    while (pending[tableName]?.length > 0) {
      const response = await docClient.send(
        new BatchWriteCommand({ RequestItems: pending })
      );
      const unprocessed = response.UnprocessedItems?.[tableName] || [];
      if (unprocessed.length === 0) break;

      attempt += 1;
      if (attempt > 6) {
        throw new Error(
          `Exceeded retries writing ${unprocessed.length} remaining items to ${tableName}.`
        );
      }
      await delay(100 * 2 ** attempt);
      pending = { [tableName]: unprocessed };
    }
  }
}

async function putIfNeeded(tableName, item, keyField, reset) {
  try {
    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: item,
        ...(reset
          ? {}
          : { ConditionExpression: `attribute_not_exists(${keyField})` }),
      })
    );
    return reset ? 'upserted' : 'created';
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      return 'exists';
    }
    throw err;
  }
}

async function backfillUsersAndRoles({ reset, now }) {
  const users = await scanAllPages({ TableName: RBAC_TABLES.users });
  let backfilledCount = 0;
  let assignedRolesCount = 0;

  for (const user of users) {
    const missingStatus = !user.status;
    const missingAuthVersion = user.authorizationVersion === undefined;

    if (missingStatus || missingAuthVersion) {
      await docClient.send(
        new UpdateCommand({
          TableName: RBAC_TABLES.users,
          Key: { email: user.email },
          UpdateExpression:
            'SET #status = if_not_exists(#status, :active), authorizationVersion = if_not_exists(authorizationVersion, :v1), updatedAt = :now',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':active': 'ACTIVE',
            ':v1': 1,
            ':now': now,
          },
        })
      );
      backfilledCount += 1;
    }

    const existingAssignments = await docClient.send(
      new QueryCommand({
        TableName: RBAC_TABLES.userRoles,
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': user.userId },
      })
    );

    if (reset || (existingAssignments.Items || []).length === 0) {
      const targetRoleId =
        LEGACY_ROLE_TO_RBAC_ROLE_ID[user.role] || 'role-employee';
      try {
        await docClient.send(
          new PutCommand({
            TableName: RBAC_TABLES.userRoles,
            Item: {
              userId: user.userId,
              roleId: targetRoleId,
              assignedBy: 'system-seed',
              assignedAt: now,
              status: 'ACTIVE',
            },
            ...(reset
              ? {}
              : {
                  ConditionExpression:
                    'attribute_not_exists(userId) AND attribute_not_exists(roleId)',
                }),
          })
        );
        assignedRolesCount += 1;
      } catch (err) {
        if (err?.name !== 'ConditionalCheckFailedException') {
          throw err;
        }
      }
    }
  }

  return {
    totalUsers: users.length,
    backfilledCount,
    assignedRolesCount,
  };
}

export async function runRbacSeed({ reset = false } = {}) {
  const now = new Date().toISOString();

  console.log('1/5 Ensuring DynamoDB RBAC tables and GSIs...');
  const tableResults = await ensureRbacSchema();
  for (const res of tableResults) {
    console.log(`  - ${res.tableName}: ${res.status}`);
  }

  console.log('2/5 Ensuring default demo accounts exist in users table...');
  await seedPrivilegedAccounts({ overwrite: false });

  console.log('3/5 Seeding roles, permissions, and UPVC menu hierarchy...');
  let rolesCreated = 0;
  for (const role of STARTER_ROLES) {
    const status = await putIfNeeded(
      RBAC_TABLES.roles,
      { ...role, createdAt: now, updatedAt: now },
      'roleId',
      reset
    );
    if (status !== 'exists') rolesCreated += 1;
  }

  let permissionsCreated = 0;
  for (const perm of STARTER_PERMISSIONS) {
    const status = await putIfNeeded(
      RBAC_TABLES.permissions,
      { ...perm, createdAt: now, updatedAt: now },
      'permissionCode',
      reset
    );
    if (status !== 'exists') permissionsCreated += 1;
  }

  let menusCreated = 0;
  for (const menu of STARTER_MENUS) {
    const status = await putIfNeeded(
      RBAC_TABLES.menus,
      { ...menu, createdAt: now, updatedAt: now },
      'menuId',
      reset
    );
    if (status !== 'exists') menusCreated += 1;
  }

  console.log('4/5 Seeding starter role-permission matrices...');
  const allStarterGrants = buildStarterRolePermissionItems({
    menus: STARTER_MENUS,
    updatedBy: 'system-seed',
    updatedAt: now,
  });

  let rolePermissionsWritten = 0;
  for (const role of STARTER_ROLES) {
    const existingKeys = await queryAllPages({
      TableName: RBAC_TABLES.rolePermissions,
      KeyConditionExpression: 'roleId = :roleId',
      ExpressionAttributeValues: { ':roleId': role.roleId },
      ProjectionExpression: 'roleId, menuPermissionKey',
    });
    if (reset && existingKeys.length > 0) {
      await batchWriteItems(
        RBAC_TABLES.rolePermissions,
        existingKeys.map((key) => ({ DeleteRequest: { Key: key } }))
      );
    }

    if (reset || existingKeys.length === 0) {
      const grantsForRole = allStarterGrants.filter(
        (item) => item.roleId === role.roleId
      );
      await batchWriteItems(
        RBAC_TABLES.rolePermissions,
        grantsForRole.map((item) => ({ PutRequest: { Item: item } }))
      );
      rolePermissionsWritten += grantsForRole.length;
    }
  }

  console.log('5/5 Backfilling existing users and RbacUserRoles...');
  const userSync = await backfillUsersAndRoles({ reset, now });

  if (
    reset ||
    rolesCreated > 0 ||
    permissionsCreated > 0 ||
    menusCreated > 0 ||
    rolePermissionsWritten > 0 ||
    userSync.assignedRolesCount > 0
  ) {
    await docClient.send(
      new PutCommand({
        TableName: RBAC_TABLES.auditLogs,
        Item: {
          entityKey: 'SYSTEM#RBAC',
          createdAt: `${now}#${randomUUID().slice(0, 8)}`,
          logScope: 'ALL',
          actorUserId: 'system-seed',
          actorEmail: 'system-seed',
          action: reset ? 'RBAC_SEED_RESET' : 'RBAC_SEEDED',
          details: {
            rolesCreated,
            permissionsCreated,
            menusCreated,
            rolePermissionsWritten,
            ...userSync,
          },
        },
      })
    );
  }

  return {
    tableResults,
    rolesCreated,
    permissionsCreated,
    menusCreated,
    rolePermissionsWritten,
    ...userSync,
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const resetFlag = process.argv.includes('--reset');
  runRbacSeed({ reset: resetFlag })
    .then((summary) => {
      console.log('\nRBAC seed completed successfully:');
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error('\nRBAC seed failed:', err);
      process.exitCode = 1;
    });
}
