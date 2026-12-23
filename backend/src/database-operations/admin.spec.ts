import * as bcrypt from 'bcryptjs';
import { getAdminCredentials, provisionAdmin } from '../../scripts/admin';
import { PrismaClient } from '../../prisma/generated/prisma/client';

describe('admin provisioning', () => {
  const credentials = {
    NODE_ENV: 'production',
    ADMIN_EMAIL: 'owner@example.com',
    ADMIN_PASSWORD: 'explicit-admin-password',
  };

  it.each([
    {},
    { ADMIN_EMAIL: credentials.ADMIN_EMAIL },
    { ADMIN_PASSWORD: credentials.ADMIN_PASSWORD },
    { ...credentials, ADMIN_EMAIL: 'invalid' },
    { ...credentials, ADMIN_PASSWORD: '   ' },
    { ...credentials, ADMIN_PASSWORD: 'short' },
    { ...credentials, ADMIN_PASSWORD: 'x'.repeat(73) },
  ])(
    'rejects missing or invalid credentials before a database write: %p',
    async (env) => {
      const upsert = jest.fn();
      const prisma = { user: { upsert } } as unknown as PrismaClient;
      await expect(provisionAdmin(prisma, env)).rejects.toThrow();
      expect(upsert).not.toHaveBeenCalled();
    },
  );

  it('requires explicit credentials even in development', () => {
    expect(() => getAdminCredentials({ NODE_ENV: 'development' })).toThrow(
      'explicit',
    );
  });

  it('only upserts the specified admin and hashes the explicit password in production', async () => {
    const upsert = jest.fn().mockResolvedValue({});
    // No menu or order delegates are provided: touching either fails this test.
    const prisma = { user: { upsert } } as unknown as PrismaClient;
    await provisionAdmin(prisma, credentials);

    expect(upsert).toHaveBeenCalledTimes(1);
    const args = upsert.mock.calls[0][0];
    expect(args).toEqual({
      where: { email: credentials.ADMIN_EMAIL },
      update: { role: 'ADMIN', password: expect.any(String) },
      create: {
        name: 'Admin',
        email: credentials.ADMIN_EMAIL,
        password: expect.any(String),
        role: 'ADMIN',
      },
    });
    expect(args.create.password).not.toBe(credentials.ADMIN_PASSWORD);
    expect(
      await bcrypt.compare(credentials.ADMIN_PASSWORD, args.create.password),
    ).toBe(true);
    expect(args.update.password).toBe(args.create.password);
  });
});
