export type TailwindOptions =
  { version: 3; configFile: string } | { version: 4; stylesheet: string };

const createPrettierConfigContent = (tailwind?: TailwindOptions): string => {
  const type =
    tailwind ?
      "import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions"
    : "import('prettier').Config";

  const tailwindLines =
    !tailwind ?
      []
    : [
        "  plugins: ['prettier-plugin-tailwindcss'],",
        tailwind.version === 3 ?
          `  tailwindConfig: './${tailwind.configFile}',`
        : `  tailwindStylesheet: './${tailwind.stylesheet}',`,
        "  tailwindFunctions: ['clsx', 'cn', 'cva', 'tw']"
      ];

  return [
    "import baseConfig from '@harshalkatakiya/prettier-config';",
    '',
    '/**',
    ' * @see https://prettier.io/docs/configuration',
    ` * @type {${type}}`,
    ' */',
    'const config = {',
    `  ...baseConfig${tailwindLines.length ? ',' : ''}`,
    ...tailwindLines,
    '};',
    '',
    'export default config;',
    ''
  ].join('\n');
};

export default createPrettierConfigContent;
