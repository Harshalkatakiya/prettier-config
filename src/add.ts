#!/usr/bin/env node
import chalk from 'chalk';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import inquirer from 'inquirer';
import detectTailwindVersion, {
  findTailwindConfigFile,
  findTailwindStylesheet,
  hasTailwind
} from './utils/detectTailwindVersion.js';
import getPackageManager, {
  type PackageManager
} from './utils/getPackageManager.js';
import installDependenciesCommand, {
  runScriptCommand
} from './utils/installDependenciesCommand.js';
import {
  readPackageJson,
  writePackageJson,
  type PackageJson
} from './utils/packageJson.js';
import createPrettierConfigContent, {
  type TailwindOptions
} from './utils/prettierConfigContent.js';

const projectPath = process.cwd();
const args = new Set(process.argv.slice(2));
const acceptDefaults = args.has('--yes') || args.has('-y');

const prettierIgnorePatterns = [
  'node_modules',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.output',
  '.svelte-kit',
  '.turbo',
  '.vercel',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock'
];

const prettierScripts: Record<string, string> = {
  'prettier:check': 'prettier -c .',
  prettier: 'prettier -w -u .'
};

/** Other config files Prettier would pick up instead of / alongside ours. */
const otherPrettierConfigFiles = [
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.yaml',
  '.prettierrc.yml',
  '.prettierrc.json5',
  '.prettierrc.js',
  '.prettierrc.mjs',
  '.prettierrc.cjs',
  '.prettierrc.ts',
  '.prettierrc.mts',
  '.prettierrc.cts',
  '.prettierrc.toml',
  'prettier.config.js',
  'prettier.config.mjs',
  'prettier.config.cjs',
  'prettier.config.ts',
  'prettier.config.mts',
  'prettier.config.cts'
];

const printLine = () =>
  console.log(chalk.cyan('────────────────────────────────────────────'));

const success = (message: string) =>
  console.log(chalk.green.bold(`✅ ${message}`));
const warn = (message: string) => console.log(chalk.yellow(`⚠️  ${message}`));

const fail = (message: string, error?: unknown): never => {
  console.error(
    chalk.red.bold(`\n❌ ${message}`),
    error instanceof Error ? error.message : (error ?? '')
  );
  process.exit(1);
};

const confirm = async (message: string, defaultValue: boolean) => {
  if (acceptDefaults) return defaultValue;
  const { answer } = await inquirer.prompt<{ answer: boolean }>([
    { type: 'confirm', name: 'answer', message, default: defaultValue }
  ]);
  return answer;
};

const installDependencies = (
  packageManager: PackageManager,
  withTailwind: boolean
): void => {
  const dependencies = ['prettier', '@harshalkatakiya/prettier-config'];
  if (withTailwind) dependencies.push('prettier-plugin-tailwindcss');
  const command = installDependenciesCommand(packageManager, dependencies);
  console.log(
    chalk.blueBright(`\nInstalling dependencies: ${chalk.dim(command)}\n`)
  );
  try {
    execSync(command, { stdio: 'inherit', cwd: projectPath });
    success('Dependencies installed\n');
  } catch (error) {
    fail('Failed to install dependencies:', error);
  }
};

const resolveTailwindOptions = (
  packageJson: PackageJson | null
): { options: TailwindOptions; needsReview: boolean } => {
  const version = detectTailwindVersion(projectPath, packageJson);
  if (version === 3) {
    const configFile = findTailwindConfigFile(projectPath);
    return {
      options: { version, configFile: configFile ?? 'tailwind.config.js' },
      needsReview: !configFile
    };
  }
  const stylesheet = findTailwindStylesheet(projectPath);
  return {
    options: { version, stylesheet: stylesheet ?? 'src/app/globals.css' },
    needsReview: !stylesheet
  };
};

const createPrettierConfigFile = async (
  packageJson: PackageJson | null,
  tailwind: TailwindOptions | undefined
): Promise<void> => {
  // Without "type": "module" a .js file would be treated as CommonJS.
  const fileName =
    packageJson?.type === 'module' ?
      'prettier.config.js'
    : 'prettier.config.mjs';
  const configFilePath = join(projectPath, fileName);

  const conflicting = otherPrettierConfigFiles.filter(
    (file) => file !== fileName && existsSync(join(projectPath, file))
  );
  if (packageJson?.prettier !== undefined)
    conflicting.push('package.json → "prettier"');
  if (conflicting.length) {
    warn(
      `Other Prettier config found: ${conflicting.join(', ')}.\n   Remove it so Prettier uses ${fileName}.`
    );
  }

  if (
    existsSync(configFilePath) &&
    !(await confirm(
      chalk.yellow(`${fileName} already exists. Replace it?`),
      false
    ))
  ) {
    warn(`Skipped ${fileName}`);
    return;
  }
  writeFileSync(configFilePath, createPrettierConfigContent(tailwind), 'utf-8');
  success(`Wrote ${fileName}`);
};

/** Appends any missing patterns instead of overwriting the user's file. */
const updatePrettierIgnoreFile = (): void => {
  const filePath = join(projectPath, '.prettierignore');
  const existing =
    existsSync(filePath) ? readFileSync(filePath, 'utf-8') : undefined;
  const present = new Set(
    (existing ?? '').split(/\r?\n/).map((line) => line.trim())
  );
  const missing = prettierIgnorePatterns.filter(
    (pattern) => !present.has(pattern)
  );
  if (!missing.length) {
    success('.prettierignore is already up to date');
    return;
  }
  const prefix =
    existing === undefined || existing === '' ? ''
    : existing.endsWith('\n') ? '\n'
    : '\n\n';
  writeFileSync(filePath, `${existing ?? ''}${prefix}${missing.join('\n')}\n`);
  success(
    existing === undefined ?
      'Created .prettierignore'
    : `Added ${missing.length} pattern(s) to .prettierignore`
  );
};

const addScriptsToPackageJson = (packageJson: PackageJson): void => {
  packageJson.scripts = { ...packageJson.scripts, ...prettierScripts };
  try {
    writePackageJson(projectPath, packageJson);
    success('Added "prettier" and "prettier:check" scripts to package.json');
  } catch (error) {
    fail('Failed to update package.json:', error);
  }
};

const main = async (): Promise<void> => {
  console.clear();
  console.log(chalk.bgBlue.white.bold('  PRETTIER CONFIGURATION SETUP  '));
  printLine();

  let packageJson: PackageJson | null = null;
  try {
    packageJson = readPackageJson(projectPath);
  } catch (error) {
    fail('Could not parse package.json:', error);
  }
  if (!packageJson) {
    return fail('package.json not found. Run this in your project root!');
  }

  const packageManager = getPackageManager(projectPath, packageJson);
  console.log(`Package manager: ${chalk.cyan(packageManager)}`);

  const withTailwind = await confirm(
    chalk.bold('Configure Prettier for Tailwind CSS?'),
    hasTailwind(packageJson)
  );
  const tailwind =
    withTailwind ? resolveTailwindOptions(packageJson) : undefined;
  if (tailwind) {
    console.log(`Tailwind CSS: ${chalk.cyan(`v${tailwind.options.version}`)}`);
  }

  installDependencies(packageManager, withTailwind);

  // Re-read: the install step just added devDependencies to package.json.
  packageJson = readPackageJson(projectPath) ?? packageJson;
  await createPrettierConfigFile(packageJson, tailwind?.options);
  updatePrettierIgnoreFile();
  addScriptsToPackageJson(packageJson);

  console.log();
  printLine();
  console.log(chalk.green.bold('🎉 Prettier setup complete!'));
  printLine();
  console.log(chalk.bold('\nNext steps:'));
  if (tailwind?.needsReview) {
    const key =
      tailwind.options.version === 3 ? 'tailwindConfig' : 'tailwindStylesheet';
    console.log(
      chalk.yellow(
        `- Set ${chalk.bold(key)} in your Prettier config to the correct path`
      )
    );
  }
  console.log(
    `- Run ${chalk.cyan(runScriptCommand(packageManager, 'prettier:check'))} to check formatting`
  );
  console.log(
    `- Run ${chalk.cyan(runScriptCommand(packageManager, 'prettier'))} to format your code`
  );
  printLine();
};

main().catch((error: unknown) => {
  // Ctrl+C during a prompt.
  if (error instanceof Error && error.name === 'ExitPromptError') {
    console.log(chalk.yellow('\nSetup cancelled.'));
    process.exit(130);
  }
  fail('Unexpected error:', error);
});
