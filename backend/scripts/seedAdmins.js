import 'dotenv/config';
import {
  getDefaultProvisionedAccounts,
  seedPrivilegedAccounts,
} from '../services/authService.js';

async function run() {
  const overwrite = process.argv.includes('--reset');
  const results = await seedPrivilegedAccounts({ overwrite });
  const configured = getDefaultProvisionedAccounts();

  console.log('Seeded Employee (user), Admin & Super Admin accounts in DynamoDB:');
  for (const item of results) {
    const match = configured.find(
      (acc) => acc.email.toLowerCase() === item.email
    );
    console.log(
      `- [${item.status}] role=${item.role} email=${item.email} password=${match?.password}`
    );
  }
}

run().catch((err) => {
  console.error('Failed to seed Admin accounts:', err);
  process.exitCode = 1;
});
