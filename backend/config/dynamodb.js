import 'dotenv/config';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export const DEFAULT_AWS_REGION = process.env.AWS_REGION || 'ap-south-1';

const clientConfig = {
  region: DEFAULT_AWS_REGION,
};

// Optional custom endpoint (useful only if switching to DynamoDB Local)
if (process.env.DYNAMODB_ENDPOINT) {
  clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
}

// AWS SDK v3 automatically resolves credentials from environment variables
// (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY), ~/.aws/credentials, or IAM roles.
export const dynamoClient = new DynamoDBClient(clientConfig);

export const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

export const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'Menus';
export const USERS_TABLE_NAME = process.env.DYNAMODB_USERS_TABLE_NAME || 'users';

export const RBAC_TABLES = {
  users: USERS_TABLE_NAME,
  roles: process.env.RBAC_ROLES_TABLE || 'RbacRoles',
  userRoles: process.env.RBAC_USER_ROLES_TABLE || 'RbacUserRoles',
  menus: process.env.RBAC_MENUS_TABLE || 'RbacMenus',
  permissions: process.env.RBAC_PERMISSIONS_TABLE || 'RbacPermissions',
  rolePermissions:
    process.env.RBAC_ROLE_PERMISSIONS_TABLE || 'RbacRolePermissions',
  userOverrides:
    process.env.RBAC_USER_OVERRIDES_TABLE || 'RbacUserPermissionOverrides',
  auditLogs: process.env.RBAC_AUDIT_LOGS_TABLE || 'RbacAuditLogs',
};

export const RBAC_INDEXES = {
  usersByUserId: 'userId-index',
  userRolesByRoleId: 'roleId-index',
  menusByParent: 'parentId-sortOrder-index',
  menusByKey: 'menuKey-index',
  rolePermissionsByMenu: 'menuId-roleId-index',
  auditLogsGlobal: 'logScope-createdAt-index',
  auditLogsByActor: 'actorUserId-createdAt-index',
};
