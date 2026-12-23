import { spawnSync } from 'node:child_process';
import { loadTestEnvironment } from './test-environment';

loadTestEnvironment();
const result = spawnSync(
  process.execPath,
  [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'],
  { stdio: 'inherit', env: process.env },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
