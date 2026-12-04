import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { setup } from './coverage-toyota.mjs';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it('lance la couverture PHP Toyota avec un exécutable et un PATH fixes', () => {
  vi.stubEnv('PATH', '/tmp/executables');
  const root = process.cwd();
  setup({ config: {
    root,
    coverage: { enabled: true, reportsDirectory: join(root, 'coverage-artifacts', 'node', 'root') },
  } });

  expect(execFileSync).toHaveBeenCalledExactlyOnceWith(
    '/bin/bash',
    [join(root, 'tests', 'coverage-toyota.sh')],
    expect.objectContaining({
      cwd: root,
      env: expect.objectContaining({ PATH: '/usr/sbin:/usr/bin:/sbin:/bin' }),
    }),
  );
});

it('n’installe pas le runtime PHP pendant un test JavaScript ordinaire', () => {
  const root = process.cwd();
  setup({ config: { root, coverage: { enabled: true, reportsDirectory: join(root, 'coverage') } } });
  expect(execFileSync).not.toHaveBeenCalled();
});
