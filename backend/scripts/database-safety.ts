type Environment = Record<string, string | undefined>;

function databaseTarget(value: string | undefined) {
  if (!value)
    throw new Error('An explicit PostgreSQL database URL is required.');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid PostgreSQL database URL.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !/^\/[a-zA-Z0-9_]+$/.test(url.pathname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Use a PostgreSQL URL with an explicit database name and no query parameters or fragment.',
    );
  }
  const host = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    ? 'loopback'
    : url.hostname;
  return { host, port: url.port || '5432', name: url.pathname.slice(1) };
}

export function assertTestDatabase(env: Environment): string {
  if (env.NODE_ENV !== 'test') {
    throw new Error('E2E requires NODE_ENV=test.');
  }
  if (!env.TEST_DATABASE_URL) {
    throw new Error(
      'E2E requires TEST_DATABASE_URL; DATABASE_URL is never a fallback.',
    );
  }
  const target = databaseTarget(env.TEST_DATABASE_URL);
  if (target.host !== 'loopback' || !/_(test|e2e)$/.test(target.name)) {
    throw new Error(
      'E2E requires a local database named with a _test or _e2e suffix.',
    );
  }
  return env.TEST_DATABASE_URL;
}

export function configureTestDatabase(env: Environment): string {
  const testUrl = assertTestDatabase(env);
  if (env.DATABASE_URL) {
    const app = databaseTarget(env.DATABASE_URL);
    const test = databaseTarget(testUrl);
    if (
      app.host === test.host &&
      app.port === test.port &&
      app.name === test.name
    ) {
      throw new Error(
        'The E2E database must differ from the application DATABASE_URL.',
      );
    }
  }
  env.DATABASE_URL = testUrl;
  return testUrl;
}

export function assertTestCleanup(env: Environment): void {
  const testUrl = assertTestDatabase(env);
  if (env.DATABASE_URL !== testUrl) {
    throw new Error(
      'Refusing E2E cleanup: DATABASE_URL no longer matches TEST_DATABASE_URL.',
    );
  }
}

export function assertDevelopmentDatabase(env: Environment): string {
  if (env.NODE_ENV !== 'development') {
    throw new Error('Demo seeding requires NODE_ENV=development.');
  }
  const target = databaseTarget(env.DATABASE_URL);
  if (target.host !== 'loopback' || !/_(dev|development)$/.test(target.name)) {
    throw new Error(
      'Demo seeding requires a local database named with a _dev or _development suffix.',
    );
  }
  return env.DATABASE_URL!;
}
