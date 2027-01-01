import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import menuRoutes from './routes/menuRoutes.js';
import authRoutes from './routes/authRoutes.js';
import rbacRoutes from './routes/rbacRoutes.js';
import {
  DEFAULT_AWS_REGION,
  RBAC_TABLES,
  TABLE_NAME,
  USERS_TABLE_NAME,
} from './config/dynamodb.js';
import { seedPrivilegedAccounts } from './services/authService.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

function normalizeOrigin(origin) {
  return origin.trim().replace(/\/+$/, '');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildCorsOriginValidator(rawOrigins) {
  const matchers = rawOrigins
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean)
    .map((entry) => {
      if (entry === '*') {
        return () => true;
      }
      if (!entry.includes('*')) {
        return (origin) => origin === entry;
      }
      const regex = new RegExp(
        `^${entry.split('*').map(escapeRegex).join('[^./]*')}$`
      );
      return (origin) => regex.test(origin);
    });

  return (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = normalizeOrigin(origin);
    return callback(
      null,
      matchers.some((matches) => matches(normalized))
    );
  };
}

app.use(
  cors({
    origin: buildCorsOriginValidator(CORS_ORIGIN),
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'dynamic-menu-backend',
    region: DEFAULT_AWS_REGION,
    table: TABLE_NAME,
    usersTable: USERS_TABLE_NAME,
    rbacTables: RBAC_TABLES,
  });
});

app.use('/api/menus', menuRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/rbac', rbacRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload in request body.',
    });
  }

  if (err?.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      ...(err.code ? { code: err.code } : {}),
      message: err.message,
    });
  }

  if (err?.name === 'ResourceNotFoundException') {
    const missingTable = err.tableName || TABLE_NAME;
    const keyHint =
      missingTable === USERS_TABLE_NAME
        ? 'partition key "email" (String)'
        : 'partition key "menuId" (String)';
    return res.status(503).json({
      success: false,
      message: `DynamoDB table "${missingTable}" (${keyHint}) was not found in region "${DEFAULT_AWS_REGION}". Create the table first or check your table env vars and AWS_REGION in backend/.env.`,
    });
  }

  const awsAuthErrors = new Set([
    'CredentialsProviderError',
    'UnrecognizedClientException',
    'InvalidSignatureException',
    'AccessDeniedException',
  ]);
  if (awsAuthErrors.has(err?.name)) {
    return res.status(500).json({
      success: false,
      message: `AWS DynamoDB authentication/permission error (${err.name}): ${err.message}. Check your AWS credentials, region, and IAM DynamoDB permissions in backend/.env.`,
    });
  }

  console.error('Unhandled backend error:', err);
  return res.status(500).json({
    success: false,
    message: err?.message || 'Internal server error.',
  });
});

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  app.listen(PORT, () => {
    console.log(
      `Backend server running on http://localhost:${PORT} (DynamoDB tables: ${TABLE_NAME}, ${USERS_TABLE_NAME})`
    );
    seedPrivilegedAccounts({ overwrite: false })
      .then((seeded) => {
        const created = seeded.filter((item) => item.status === 'created');
        if (created.length > 0) {
          console.log(
            `Provisioned default accounts: ${created
              .map((item) => `${item.role} (${item.email})`)
              .join(', ')}`
          );
        }
      })
      .catch((err) => {
        console.warn(
          'Warning: could not auto-seed default portal accounts on startup:',
          err.message
        );
      });
  });
}

export default app;
