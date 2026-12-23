import { isEmail } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '../prisma/generated/prisma/client';
import { Role } from '../prisma/generated/prisma/enums';

export function getAdminCredentials(env: Record<string, string | undefined>) {
  const email = env.ADMIN_EMAIL?.trim();
  const password = env.ADMIN_PASSWORD;
  if (!email || !isEmail(email) || !password || !password.trim()) {
    throw new Error(
      'Admin provisioning requires explicit ADMIN_EMAIL and ADMIN_PASSWORD.',
    );
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error(
      'ADMIN_PASSWORD must have at least 8 characters and at most 72 UTF-8 bytes.',
    );
  }
  return { email, password };
}

export async function provisionAdmin(
  prisma: Pick<PrismaClient, 'user'>,
  env: Record<string, string | undefined>,
): Promise<void> {
  const { email, password } = getAdminCredentials(env);
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { role: Role.ADMIN, password: passwordHash },
    create: {
      name: 'Admin',
      email,
      password: passwordHash,
      role: Role.ADMIN,
    },
  });
}
