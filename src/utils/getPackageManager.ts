import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { PackageJson } from './packageJson.js';

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

const lockFiles: [file: string, manager: PackageManager][] = [
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['package-lock.json', 'npm']
];

const isPackageManager = (value: string | undefined): value is PackageManager =>
  value === 'npm' || value === 'pnpm' || value === 'yarn' || value === 'bun';

/**
 * Detects the project's package manager, in order of reliability:
 * lock file → `packageManager` field → the runner that invoked this CLI → npm.
 */
const getPackageManager = (
  projectPath: string,
  packageJson: PackageJson | null
): PackageManager => {
  for (const [file, manager] of lockFiles) {
    if (existsSync(join(projectPath, file))) return manager;
  }
  const fromField = packageJson?.packageManager?.split('@')[0];
  if (isPackageManager(fromField)) return fromField;
  const fromUserAgent = process.env.npm_config_user_agent?.split('/')[0];
  if (isPackageManager(fromUserAgent)) return fromUserAgent;
  return 'npm';
};

export default getPackageManager;
