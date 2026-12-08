import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getDependencyVersion, type PackageJson } from './packageJson.js';

export type TailwindVersion = 3 | 4;

const tailwindConfigFiles = [
  'tailwind.config.ts',
  'tailwind.config.js',
  'tailwind.config.mjs',
  'tailwind.config.cjs',
  'tailwind.config.mts',
  'tailwind.config.cts'
];

/** Common locations of the main Tailwind v4 stylesheet across frameworks. */
const stylesheetCandidates = [
  'src/app/globals.css', // Next.js (src dir)
  'app/globals.css', // Next.js
  'src/styles/globals.css',
  'styles/globals.css',
  'src/index.css', // Vite + React
  'src/main.css',
  'src/style.css',
  'src/styles.css', // Angular
  'src/app.css', // SvelteKit
  'app/app.css', // React Router
  'src/assets/main.css', // Vue
  'assets/css/main.css', // Nuxt
  'src/styles/global.css', // Astro
  'resources/css/app.css' // Laravel
];

const tailwindImportPattern = /@import\s+["']tailwindcss|@tailwind\s+/;

export const findTailwindConfigFile = (
  projectPath: string
): string | undefined =>
  tailwindConfigFiles.find((file) => existsSync(join(projectPath, file)));

/** Prefers the candidate that actually imports Tailwind, then any that exists. */
export const findTailwindStylesheet = (
  projectPath: string
): string | undefined => {
  const existing = stylesheetCandidates.filter((file) =>
    existsSync(join(projectPath, file))
  );
  return (
    existing.find((file) =>
      tailwindImportPattern.test(readFileSync(join(projectPath, file), 'utf-8'))
    ) ?? existing[0]
  );
};

export const hasTailwind = (packageJson: PackageJson | null): boolean =>
  getDependencyVersion(packageJson, 'tailwindcss') !== undefined;

/**
 * Reads the major version from the `tailwindcss` dependency range. Falls back
 * to checking for a v3-style config file when the range can't be parsed.
 */
const detectTailwindVersion = (
  projectPath: string,
  packageJson: PackageJson | null
): TailwindVersion => {
  const range = getDependencyVersion(packageJson, 'tailwindcss');
  const major = Number(/(\d+)/.exec(range ?? '')?.[1]);
  if (major <= 3) return 3;
  if (major >= 4) return 4;
  return findTailwindConfigFile(projectPath) ? 3 : 4;
};

export default detectTailwindVersion;
