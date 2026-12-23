import {
  assertDevelopmentDatabase,
  assertTestCleanup,
  assertTestDatabase,
  configureTestDatabase,
} from '../../scripts/database-safety';
import { cleanTestDatabase } from '../../test/database';
import { PrismaService } from '../prisma/prisma.service';

describe('database operation safety', () => {
  const testUrl = 'postgresql://tester:secret@localhost:5432/restaurant_test';
  const validTestEnv = { NODE_ENV: 'test', TEST_DATABASE_URL: testUrl };

  it('requires a separate explicit test URL instead of falling back to DATABASE_URL', () => {
    expect(() =>
      assertTestDatabase({ NODE_ENV: 'test', DATABASE_URL: testUrl }),
    ).toThrow('TEST_DATABASE_URL');
  });

  it.each([
    ['production environment', { ...validTestEnv, NODE_ENV: 'production' }],
    ['development environment', { ...validTestEnv, NODE_ENV: 'development' }],
    ['missing environment', { TEST_DATABASE_URL: testUrl }],
    ['malformed URL', { ...validTestEnv, TEST_DATABASE_URL: 'invalid' }],
    [
      'wrong protocol',
      {
        ...validTestEnv,
        TEST_DATABASE_URL: 'mysql://localhost/restaurant_test',
      },
    ],
    [
      'application database',
      {
        ...validTestEnv,
        TEST_DATABASE_URL: 'postgresql://localhost/restaurant',
      },
    ],
    [
      'development database',
      {
        ...validTestEnv,
        TEST_DATABASE_URL: 'postgresql://localhost/restaurant_dev',
      },
    ],
    [
      'remote database',
      {
        ...validTestEnv,
        TEST_DATABASE_URL: 'postgresql://db.example.com/restaurant_test',
      },
    ],
    [
      'query override',
      { ...validTestEnv, TEST_DATABASE_URL: `${testUrl}?host=db.example.com` },
    ],
    [
      'encoded name',
      {
        ...validTestEnv,
        TEST_DATABASE_URL: 'postgresql://localhost/restaurant%5ftest',
      },
    ],
    [
      'missing name',
      { ...validTestEnv, TEST_DATABASE_URL: 'postgresql://localhost/' },
    ],
  ])('rejects %s before replacing the application URL', (_name, env) => {
    const config = {
      ...env,
      DATABASE_URL: 'postgresql://localhost/restaurant_dev',
    };
    expect(() => configureTestDatabase(config)).toThrow();
    expect(config.DATABASE_URL).toBe('postgresql://localhost/restaurant_dev');
  });

  it('rejects the application target even with different credentials and a loopback alias', () => {
    expect(() =>
      configureTestDatabase({
        ...validTestEnv,
        DATABASE_URL: 'postgres://app:other@127.0.0.1/restaurant_test',
      }),
    ).toThrow('must differ');
  });

  it('uses the dedicated test database and permits guarded cleanup', () => {
    const config = {
      ...validTestEnv,
      DATABASE_URL: 'postgresql://localhost/restaurant_dev',
    };
    expect(configureTestDatabase(config)).toBe(testUrl);
    expect(config.DATABASE_URL).toBe(testUrl);
    expect(() => assertTestCleanup(config)).not.toThrow();
  });

  it('rejects cleanup if the active URL changes', () => {
    expect(() =>
      assertTestCleanup({
        ...validTestEnv,
        DATABASE_URL: 'postgresql://localhost/restaurant_dev',
      }),
    ).toThrow('Refusing E2E cleanup');
  });

  it('does not execute any cleanup queries when test configuration is missing', async () => {
    const saved = process.env.TEST_DATABASE_URL;
    delete process.env.TEST_DATABASE_URL;
    const deleteMany = jest.fn();
    const transaction = jest.fn();
    const prisma = {
      orderItem: { deleteMany },
      order: { deleteMany },
      productOption: { deleteMany },
      product: { deleteMany },
      category: { deleteMany },
      user: { deleteMany },
      $transaction: transaction,
    } as unknown as PrismaService;
    try {
      await expect(cleanTestDatabase(prisma)).rejects.toThrow(
        'TEST_DATABASE_URL',
      );
      expect(deleteMany).not.toHaveBeenCalled();
      expect(transaction).not.toHaveBeenCalled();
    } finally {
      if (saved === undefined) delete process.env.TEST_DATABASE_URL;
      else process.env.TEST_DATABASE_URL = saved;
    }
  });

  it.each(['production', 'test', undefined])(
    'blocks demo seeding in %s',
    (NODE_ENV) => {
      expect(() =>
        assertDevelopmentDatabase({
          NODE_ENV,
          DATABASE_URL: 'postgresql://localhost/restaurant_dev',
        }),
      ).toThrow('NODE_ENV=development');
    },
  );

  it.each([
    undefined,
    'postgresql://localhost/restaurant',
    'postgresql://localhost/restaurant_test',
    'postgresql://production.example.com/restaurant_dev',
    'postgresql://localhost/restaurant_dev?host=production.example.com',
  ])('blocks demo seeding against an unsafe target %s', (DATABASE_URL) => {
    expect(() =>
      assertDevelopmentDatabase({ NODE_ENV: 'development', DATABASE_URL }),
    ).toThrow();
  });

  it('allows demo seeding against an explicit local development database', () => {
    const DATABASE_URL = 'postgresql://localhost/restaurant_dev';
    expect(
      assertDevelopmentDatabase({ NODE_ENV: 'development', DATABASE_URL }),
    ).toBe(DATABASE_URL);
  });
});
