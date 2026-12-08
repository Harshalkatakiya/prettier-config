import type { PackageManager } from './getPackageManager.js';

const addDevCommands: Record<PackageManager, string> = {
  npm: 'npm install --save-dev',
  pnpm: 'pnpm add -D',
  yarn: 'yarn add -D',
  bun: 'bun add -D'
};

const runCommands: Record<PackageManager, string> = {
  npm: 'npm run',
  pnpm: 'pnpm',
  yarn: 'yarn',
  bun: 'bun run'
};

const installDependenciesCommand = (
  packageManager: PackageManager,
  dependencies: string[]
): string => `${addDevCommands[packageManager]} ${dependencies.join(' ')}`;

export const runScriptCommand = (
  packageManager: PackageManager,
  script: string
): string => `${runCommands[packageManager]} ${script}`;

export default installDependenciesCommand;
