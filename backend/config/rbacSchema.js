import {
  CreateTableCommand,
  DescribeTableCommand,
  UpdateTableCommand,
  waitUntilTableExists,
} from '@aws-sdk/client-dynamodb';
import {
  dynamoClient,
  RBAC_INDEXES,
  RBAC_TABLES,
} from './dynamodb.js';

function gsiAll(indexName, hashKey, rangeKey = null) {
  const keySchema = [{ AttributeName: hashKey, KeyType: 'HASH' }];
  if (rangeKey) {
    keySchema.push({ AttributeName: rangeKey, KeyType: 'RANGE' });
  }
  return {
    IndexName: indexName,
    KeySchema: keySchema,
    Projection: { ProjectionType: 'ALL' },
  };
}

export function getRbacTableDefinitions() {
  return [
    {
      TableName: RBAC_TABLES.roles,
      AttributeDefinitions: [{ AttributeName: 'roleId', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'roleId', KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.userRoles,
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' },
        { AttributeName: 'roleId', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'roleId', KeyType: 'RANGE' },
      ],
      GlobalSecondaryIndexes: [
        gsiAll(RBAC_INDEXES.userRolesByRoleId, 'roleId', 'userId'),
      ],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.menus,
      AttributeDefinitions: [
        { AttributeName: 'menuId', AttributeType: 'S' },
        { AttributeName: 'parentId', AttributeType: 'S' },
        { AttributeName: 'sortOrder', AttributeType: 'N' },
        { AttributeName: 'menuKey', AttributeType: 'S' },
      ],
      KeySchema: [{ AttributeName: 'menuId', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        gsiAll(RBAC_INDEXES.menusByParent, 'parentId', 'sortOrder'),
        gsiAll(RBAC_INDEXES.menusByKey, 'menuKey'),
      ],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.permissions,
      AttributeDefinitions: [
        { AttributeName: 'permissionCode', AttributeType: 'S' },
      ],
      KeySchema: [{ AttributeName: 'permissionCode', KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.rolePermissions,
      AttributeDefinitions: [
        { AttributeName: 'roleId', AttributeType: 'S' },
        { AttributeName: 'menuPermissionKey', AttributeType: 'S' },
        { AttributeName: 'menuId', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'roleId', KeyType: 'HASH' },
        { AttributeName: 'menuPermissionKey', KeyType: 'RANGE' },
      ],
      GlobalSecondaryIndexes: [
        gsiAll(RBAC_INDEXES.rolePermissionsByMenu, 'menuId', 'roleId'),
      ],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.userOverrides,
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' },
        { AttributeName: 'menuPermissionKey', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'menuPermissionKey', KeyType: 'RANGE' },
      ],
      BillingMode: 'PAY_PER_REQUEST',
    },
    {
      TableName: RBAC_TABLES.auditLogs,
      AttributeDefinitions: [
        { AttributeName: 'entityKey', AttributeType: 'S' },
        { AttributeName: 'createdAt', AttributeType: 'S' },
        { AttributeName: 'logScope', AttributeType: 'S' },
        { AttributeName: 'actorUserId', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'entityKey', KeyType: 'HASH' },
        { AttributeName: 'createdAt', KeyType: 'RANGE' },
      ],
      GlobalSecondaryIndexes: [
        gsiAll(RBAC_INDEXES.auditLogsGlobal, 'logScope', 'createdAt'),
        gsiAll(RBAC_INDEXES.auditLogsByActor, 'actorUserId', 'createdAt'),
      ],
      BillingMode: 'PAY_PER_REQUEST',
    },
  ];
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForGsiActive(tableName, indexName, maxWaitMs = 300000) {
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    const desc = await dynamoClient.send(
      new DescribeTableCommand({ TableName: tableName })
    );
    const gsi = desc.Table?.GlobalSecondaryIndexes?.find(
      (item) => item.IndexName === indexName
    );
    if (gsi?.IndexStatus === 'ACTIVE') {
      return;
    }
    await delay(3000);
  }
  throw new Error(
    `Timed out waiting for GSI "${indexName}" on table "${tableName}" to become ACTIVE.`
  );
}

/** Ensure an individual DynamoDB table exists (creates it if missing). */
async function ensureTable(definition) {
  const { TableName } = definition;
  try {
    const existing = await dynamoClient.send(
      new DescribeTableCommand({ TableName })
    );
    return {
      tableName: TableName,
      status: 'exists',
      description: existing.Table,
    };
  } catch (err) {
    if (err?.name === 'AccessDeniedException') {
      return { tableName: TableName, status: 'skipped_access_denied' };
    }
    if (err?.name !== 'ResourceNotFoundException') {
      throw err;
    }
  }

  try {
    await dynamoClient.send(new CreateTableCommand(definition));
    await waitUntilTableExists(
      { client: dynamoClient, maxWaitTime: 60 },
      { TableName }
    );
    for (const gsi of definition.GlobalSecondaryIndexes || []) {
      await waitForGsiActive(TableName, gsi.IndexName);
    }
    return { tableName: TableName, status: 'created' };
  } catch (err) {
    if (err?.name === 'ResourceInUseException') {
      await waitUntilTableExists(
        { client: dynamoClient, maxWaitTime: 60 },
        { TableName }
      );
      for (const gsi of definition.GlobalSecondaryIndexes || []) {
        await waitForGsiActive(TableName, gsi.IndexName);
      }
      return { tableName: TableName, status: 'exists' };
    }
    if (err?.name === 'AccessDeniedException') {
      return { tableName: TableName, status: 'skipped_access_denied' };
    }
    throw err;
  }
}

/** Ensure the `users` table has `userId-index` for O(1) userId lookups. */
export async function ensureUsersTableAndIndex() {
  const tableName = RBAC_TABLES.users;
  let result = await ensureTable({
    TableName: tableName,
    AttributeDefinitions: [
      { AttributeName: 'email', AttributeType: 'S' },
      { AttributeName: 'userId', AttributeType: 'S' },
    ],
    KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }],
    GlobalSecondaryIndexes: [gsiAll(RBAC_INDEXES.usersByUserId, 'userId')],
    BillingMode: 'PAY_PER_REQUEST',
  });

  if (result.status !== 'exists') {
    return result;
  }

  const hasUserIdIndex = result.description?.GlobalSecondaryIndexes?.some(
    (g) => g.IndexName === RBAC_INDEXES.usersByUserId
  );

  if (hasUserIdIndex) {
    await waitForGsiActive(tableName, RBAC_INDEXES.usersByUserId);
    return { tableName, status: 'exists_with_index' };
  }

  try {
    await dynamoClient.send(
      new UpdateTableCommand({
        TableName: tableName,
        AttributeDefinitions: [{ AttributeName: 'userId', AttributeType: 'S' }],
        GlobalSecondaryIndexUpdates: [
          {
            Create: gsiAll(RBAC_INDEXES.usersByUserId, 'userId'),
          },
        ],
      })
    );
    await waitForGsiActive(tableName, RBAC_INDEXES.usersByUserId);
    result = { tableName, status: 'index_added' };
  } catch (err) {
    if (err?.name === 'AccessDeniedException') {
      return { tableName, status: 'index_skipped_access_denied' };
    }
    if (err?.name === 'ResourceInUseException') {
      await waitForGsiActive(tableName, RBAC_INDEXES.usersByUserId);
      return { tableName, status: 'index_added' };
    }
    throw err;
  }

  return result;
}

/** Ensure all RBAC tables and `users` userId GSI exist and are ACTIVE. */
export async function ensureRbacSchema() {
  const definitions = getRbacTableDefinitions();
  return Promise.all([
    ensureUsersTableAndIndex(),
    ...definitions.map((def) => ensureTable(def)),
  ]);
}
