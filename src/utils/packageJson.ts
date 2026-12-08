import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface PackageJson {
  type?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  prettier?: unknown;
  [key: string]: unknown;
}

export const packageJsonPath = (projectPath: string): string =>
  join(projectPath, 'package.json');

export const readPackageJson = (projectPath: string): PackageJson | null => {
  const filePath = packageJsonPath(projectPath);
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, 'utf-8')) as PackageJson;
};

/** Writes package.json back while keeping the file's existing indentation. */
export const writePackageJson = (
  projectPath: string,
  packageJson: PackageJson
): void => {
  const filePath = packageJsonPath(projectPath);
  const raw = existsSync(filePath) ? readFileSync(filePath, 'utf-8') : '';
  const indent = /^(\s+)"/m.exec(raw)?.[1] ?? 2;
  writeFileSync(filePath, `${JSON.stringify(packageJson, null, indent)}\n`);
};

export const getDependencyVersion = (
  packageJson: PackageJson | null,
  name: string
): string | undefined =>
  packageJson?.dependencies?.[name] ?? packageJson?.devDependencies?.[name];
