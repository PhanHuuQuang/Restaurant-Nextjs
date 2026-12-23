import * as dotenv from 'dotenv';
import { defineConfig, env } from 'prisma/config';

if (process.env.NODE_ENV !== 'test') dotenv.config({ quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: env('DATABASE_URL'),
  },
  migrations: {
    path: 'prisma/migrations',
    seed: 'npm run seed:demo',
  },
});
