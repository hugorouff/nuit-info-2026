import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export function setup(project) {
  const { root, coverage } = project.config;
  const reports = relative(root, coverage.reportsDirectory).split(/[\\/]/);
  if (!coverage.enabled || reports[0] !== 'coverage-artifacts' || reports[1] !== 'node') return;

  // Toyota collecte les rapports contenus dans coverage-artifacts.
  execFileSync('bash', [fileURLToPath(new URL('./coverage-toyota.sh', import.meta.url))], {
    cwd: root,
    stdio: 'inherit',
  });
}
