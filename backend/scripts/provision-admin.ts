import 'dotenv/config';
import { PrismaClient } from '../prisma/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getAdminCredentials, provisionAdmin } from './admin';

async function main() {
  getAdminCredentials(process.env);
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    await provisionAdmin(prisma, process.env);
    console.log('Admin provisioned successfully.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : 'Admin provisioning failed.',
  );
  process.exitCode = 1;
});
