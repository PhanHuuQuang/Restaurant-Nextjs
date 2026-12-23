import * as path from 'node:path';
import * as dotenv from 'dotenv';
import { configureTestDatabase } from './database-safety';

export function loadTestEnvironment(): void {
  dotenv.config({
    path: path.resolve(__dirname, '..', '.env.test.local'),
    quiet: true,
  });
  process.env.NODE_ENV ??= 'test';
  configureTestDatabase(process.env);
  process.env.JWT_SECRET_KEY = 'e2e-only-access-secret';
  process.env.JWT_REFRESH_SECRET_KEY = 'e2e-only-refresh-secret';
  process.env.GOOGLE_CLIENT_ID = 'e2e-only-client';
  process.env.GOOGLE_CLIENT_SECRET = 'e2e-only-secret';
}
