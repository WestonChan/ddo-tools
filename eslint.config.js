import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import { defineConfig, includeIgnoreFile } from 'eslint/config'
import { noComments } from './eslint-rules/no-comments.js'
import { noCaseCollidingModules } from './eslint-rules/no-case-colliding-modules.js'
import { importsFirst } from './eslint-rules/imports-first.js'
import { noMiddleDot } from './eslint-rules/no-middle-dot.js'
import { capturedApiRejections } from './eslint-rules/captured-api-rejections.js'

const FEATURE_NAMES = ['build', 'character', 'gear', 'landing', 'resources', 'settings']

const filterChipRowRestriction = {
  regex: '(^|/)FilterChipRow(\\.[cm]?[jt]sx?)?$',
  message:
    'Mount DeclaredFilterChipRow so every filter declares its option loading and error handling.',
}
const hoverCardPath = '(^|/)(components|HoverCard)(/index)?(\\.[cm]?[jt]sx?)?/?$'
const hoverCardControlRestriction = {
  regex: hoverCardPath,
  importNames: ['useHoverCardControl'],
  message:
    'Use useHoverCard for pointer and keyboard. Reserve useHoverCardControl for a list with one card for many options.',
}
const cardShellRestriction = {
  regex:
    '(^|/)(components(/index)?|DetailCard(/(index|DetailCard|DetailCardSections))?|DetailCardSections)(\\.[cm]?[jt]sx?)?/?$',
  importNames: ['StructuredDetailCard', 'detailCardSection'],
  message: 'Supply facts and sections to ResourceCard. Only the renderer builds the detail card.',
}
const cardConstructorRestriction = {
  regex: hoverCardPath,
  importNames: ['createHoverCard'],
  message:
    'Declare resource cards in referenceCards and open them through ReferenceName or referenceHoverCard.',
}

function importRestrictions(files, patterns, ignores = []) {
  return { files, ignores, rules: { 'no-restricted-imports': ['error', { patterns }] } }
}

const sharedImports = [
  {
    regex: '^(\\.\\./)+(features|app)(/|$)',
    message: 'Shared code never imports from features/ or app/.',
  },
  filterChipRowRestriction,
]

const featureImportRestrictions = FEATURE_NAMES.flatMap((featureName) => {
  const boundaries = [
    { regex: '^(\\.\\./)+app(/|$)', message: 'Features never import from app/.' },
    {
      regex: `^(\\.\\./)+(features/)?(${FEATURE_NAMES.filter((other) => other !== featureName).join('|')})(/|$)`,
      message:
        'Features never import from each other; move shared code to src/components, src/hooks or src/lib.',
    },
  ]
  const imports = [...boundaries, hoverCardControlRestriction]
  const feature = [...imports, filterChipRowRestriction]
  const root = `src/features/${featureName}`
  if (featureName !== 'resources') return [importRestrictions([`${root}/**`], feature)]
  return [
    importRestrictions(
      [`${root}/**`],
      [...feature, cardConstructorRestriction, cardShellRestriction],
    ),
    importRestrictions(
      [`${root}/components/detail/ResourceCard.tsx`, `${root}/**/*.test.ts`],
      [...feature, cardConstructorRestriction],
    ),
    importRestrictions(
      [`${root}/components/detail/referenceCards.tsx`],
      [...feature, cardShellRestriction],
    ),
    importRestrictions([`${root}/**/*.test.tsx`], feature),
    importRestrictions(
      [`${root}/components/detail/SocketPicker.tsx`],
      [...boundaries, filterChipRowRestriction, cardConstructorRestriction, cardShellRestriction],
    ),
    importRestrictions(
      [`${root}/filters/**`],
      [...imports, cardConstructorRestriction, cardShellRestriction],
    ),
    importRestrictions([`${root}/filters/**/*.test.ts`], [...imports, cardConstructorRestriction]),
    importRestrictions([`${root}/filters/**/*.test.tsx`], imports),
  ]
})

const importRestrictionGroups = [
  importRestrictions(['**/*.{js,jsx,mjs,cjs,ts,tsx}'], [hoverCardControlRestriction]),
  importRestrictions(
    ['src/components/**', 'src/hooks/**', 'src/lib/**', 'src/stores/**', 'src/test/**'],
    [...sharedImports, hoverCardControlRestriction],
  ),
  importRestrictions(
    ['src/components/index.ts', 'src/components/Combobox.tsx', 'src/components/HoverCard/**'],
    sharedImports,
  ),
  ...featureImportRestrictions,
  importRestrictions(
    ['src/*.{ts,tsx}', 'src/app/**'],
    [
      {
        regex: '^(\\.\\.?/)+features/[^/]+/.+',
        message:
          'Import a feature through its barrel; load its lazyViews only with import(), so its views stay out of the startup bundle.',
      },
      filterChipRowRestriction,
      hoverCardControlRestriction,
    ],
    ['**/*.test.{ts,tsx}'],
  ),
]

const SENTRY_REPLAY_RESTRICTED_PROPERTIES = ['getReplay', 'replayIntegration'].map((property) => ({
  object: 'Sentry',
  property,
  message:
    "Session Replay loads from src/lib/sentryReplay.ts after init; read it through getClient().getIntegrationByName('Replay') so it stays out of the startup bundle.",
}))

function restrictionsOf(names, message) {
  return {
    globals: names.map((name) => ({ name, message })),
    properties: names.map((property) => ({ property, message })),
  }
}

const STORAGE_RESTRICTIONS = restrictionsOf(
  ['localStorage', 'sessionStorage'],
  'Persisted values go through src/lib/persistedState.ts, which validates what it reads and never lets a blocked store throw.',
)

const NEWER_THAN_BUILD_TARGETS_PROPERTIES = [
  {
    object: 'Response',
    property: 'json',
    message:
      'Firefox 114 and Safari 16.4, which the build targets, lack it: use new Response(JSON.stringify(...)).',
  },
]

const REQUEST_RESTRICTIONS = restrictionsOf(
  ['fetch', 'XMLHttpRequest'],
  'Ask for game data with fetchApiJson or fetchApiPage from src/lib/api; src/lib/api/answerSource.ts alone decides who answers, and src/lib/browserCopy/publishedPair.ts alone downloads the copy.',
)

const FIXED_BOX_RESTRICTIONS = restrictionsOf(
  ['innerWidth', 'innerHeight', 'clientWidth', 'clientHeight'],
  'Measure placement and available space together through src/components/fixedBox.tsx.',
)

const SOURCE_FILES = ['src/**/*.{ts,tsx}']
const TEST_FILES = ['**/*.test.{ts,tsx}']
const REQUESTING_FILES = ['src/lib/api/answerSource.ts', 'src/lib/browserCopy/publishedPair.ts']

function browserAccessRestriction(files, restrictions, additionalProperties = []) {
  return {
    files,
    ignores: TEST_FILES,
    rules: {
      'no-restricted-globals': ['error', ...restrictions.flatMap(({ globals }) => globals)],
      'no-restricted-properties': [
        'error',
        ...NEWER_THAN_BUILD_TARGETS_PROPERTIES,
        ...additionalProperties,
        ...restrictions.flatMap(({ properties }) => properties),
      ],
    },
  }
}

const browserAccessRestrictions = [
  browserAccessRestriction(
    SOURCE_FILES,
    [STORAGE_RESTRICTIONS, REQUEST_RESTRICTIONS],
    SENTRY_REPLAY_RESTRICTED_PROPERTIES,
  ),
  browserAccessRestriction(
    [
      'src/components/AnchoredMenu.tsx',
      'src/components/Combobox.tsx',
      'src/components/HoverCard/HoverCard.tsx',
    ],
    [STORAGE_RESTRICTIONS, REQUEST_RESTRICTIONS, FIXED_BOX_RESTRICTIONS],
    SENTRY_REPLAY_RESTRICTED_PROPERTIES,
  ),
  browserAccessRestriction(
    ['src/lib/sentryReplay.ts'],
    [STORAGE_RESTRICTIONS, REQUEST_RESTRICTIONS],
  ),
  browserAccessRestriction(
    ['src/lib/persistedState.ts', 'src/test/**'],
    [REQUEST_RESTRICTIONS],
    SENTRY_REPLAY_RESTRICTED_PROPERTIES,
  ),
  browserAccessRestriction(
    REQUESTING_FILES,
    [STORAGE_RESTRICTIONS],
    SENTRY_REPLAY_RESTRICTED_PROPERTIES,
  ),
]

const capturedRejectionRestriction = {
  files: [...TEST_FILES, 'src/test/**', 'e2e/**'],
  ignores: [
    'src/test/capturedAnswer.ts',
    'src/lib/api/client.test.ts',
    'src/lib/api/rejectedFilterValue.test.ts',
  ],
  rules: { 'local/captured-api-rejections': 'error' },
}

const barrelReExportRestriction = {
  files: ['src/**/index.ts'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector:
          'ExportNamedDeclaration[source.value=/^\\.\\.\\//], ExportAllDeclaration[source.value=/^\\.\\.\\//]',
        message: "A barrel re-exports its own directory's modules, never a sibling directory's.",
      },
    ],
  },
}

const exactRoleNameRestriction = {
  files: ['e2e/**'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector:
          "CallExpression[callee.property.name='getByRole'] > ObjectExpression:has(> Property[key.name='name'][value.value=type(string)]):not(:has(> Property[key.name='exact']))",
        message:
          'getByRole with a string name needs exact: true — a second link or button containing the same text breaks the lookup.',
      },
      {
        selector: 'ImportDeclaration[source.value=/\\.json$/][attributes.length=0]',
        message: 'JSON imports in e2e specs need with { type: "json" }.',
      },
    ],
  },
}

const jsxAttributeRestrictions = {
  files: ['src/**/*.tsx'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector:
          "JSXAttribute[name.name='style'] Property:matches([key.name='fontSize'], [key.value='fontSize'])",
        message: 'Move inline fontSize to a stylesheet so the shared touch text size can apply.',
      },
      {
        selector: "JSXAttribute[name.name='aria-haspopup'][value.value=/^(true|menu)$/]",
        message:
          'aria-haspopup="true" claims a role="menu" popup. AnchoredMenu is a group; keep aria-expanded + aria-controls instead.',
      },
    ],
  },
}

const detailVariantComparisonRestriction = {
  files: [
    'src/features/resources/components/detail/**/*.{ts,tsx}',
    'src/components/DetailCard/**/*.{ts,tsx}',
  ],
  ignores: ['**/*.test.{ts,tsx}', 'src/components/DetailCard/DetailCard.tsx'],
  rules: {
    'no-restricted-syntax': [
      ...jsxAttributeRestrictions.rules['no-restricted-syntax'],
      {
        selector:
          "BinaryExpression[left.name='variant'], BinaryExpression[right.name='variant'], BinaryExpression[left.property.name='variant'], BinaryExpression[right.property.name='variant']",
        message: 'Select section views through the shared detail card renderer.',
      },
      {
        selector:
          "MemberExpression[computed=true][property.name='variant'], MemberExpression[computed=true][property.value='variant'], SwitchStatement[discriminant.name='variant'], SwitchStatement[discriminant.property.name='variant']",
        message: 'Only the shared detail card renderer reads variant.',
      },
      {
        selector: "Identifier[name='variant']",
        message: 'Resource card definitions cannot receive or read variant.',
      },
    ],
  },
}

const apiListResponseRestriction = {
  files: ['src/lib/api/**/*.ts', 'src/features/*/queries/**/*.{ts,tsx}'],
  ignores: ['**/index.ts'],
  rules: {
    'no-restricted-syntax': [
      ...jsxAttributeRestrictions.rules['no-restricted-syntax'],
      {
        selector:
          "CallExpression[callee.name='fetchApiJson'] > TSTypeParameterInstantiation > TSArrayType, CallExpression[callee.name='fetchApiJson'] > TSTypeParameterInstantiation > TSTypeOperator > TSArrayType, CallExpression[callee.name='fetchApiJson'] > TSTypeParameterInstantiation > TSTypeReference[typeName.name=/^(Array|ReadonlyArray)$/]",
        message: 'List routes return envelopes. Use fetchApiPage to read their rows and total.',
      },
    ],
  },
}

const apiPathRestrictions = [
  { ...jsxAttributeRestrictions, files: ['src/**/*.{ts,tsx}'] },
  barrelReExportRestriction,
  detailVariantComparisonRestriction,
  apiListResponseRestriction,
].map(({ files, ignores = [], rules }) => ({
  files,
  ignores: [...ignores, 'src/lib/api/**', '**/*.test.{ts,tsx}'],
  rules: {
    'no-restricted-syntax': [
      ...rules['no-restricted-syntax'],
      {
        selector: 'TemplateElement[value.raw=/^\\u002fv1\\u002f/]',
        message: 'Build API detail paths with apiDetailPath.',
      },
      {
        selector: 'Literal[value=/^\\u002fv1\\u002f/]:not([value=/^\\u002fv1\\u002f[a-z-]+$/])',
        message:
          'Build API detail paths with apiDetailPath; bare collection paths may stay literal.',
      },
    ],
  },
}))

const EMPTY_TYPE_NAME_SUFFIXES = [
  'Manager',
  'Helper',
  'Helpers',
  'Util',
  'Utils',
  'Info',
  'Data',
  'Wrapper',
  'Handler',
  'Processor',
  'Impl',
]

const typeNamingConvention = {
  selector: 'typeLike',
  format: ['PascalCase'],
  custom: {
    regex: `(${EMPTY_TYPE_NAME_SUFFIXES.join('|')})$`,
    match: false,
  },
}

const interfacePrefixConvention = {
  selector: 'interface',
  format: ['PascalCase'],
  custom: { regex: '^I[A-Z]', match: false },
}

const typeNamingRules = {
  files: ['**/*.{ts,tsx}'],
  rules: {
    '@typescript-eslint/naming-convention': [
      'error',
      typeNamingConvention,
      interfacePrefixConvention,
    ],
  },
}

const booleanNamingRules = {
  files: ['src/**/*.{ts,tsx}', 'e2e/**/*.ts', 'eslint-rules/**/*.ts'],
  ignores: ['src/lib/api/types.ts'],
  languageOptions: {
    parserOptions: { project: './tsconfig.test.json', tsconfigRootDir: import.meta.dirname },
  },
  rules: {
    '@typescript-eslint/naming-convention': [
      'error',
      typeNamingConvention,
      interfacePrefixConvention,
      {
        selector: ['variable', 'parameter', 'typeProperty', 'classProperty', 'accessor'],
        types: ['boolean'],
        format: ['PascalCase'],
        prefix: ['is', 'has', 'can', 'should', 'was', 'will', 'does', 'did', 'are', 'includes'],
        filter: { regex: '^(aria-|data-|inert$|matches$)', match: false },
      },
    ],
  },
}

export default defineConfig([
  includeIgnoreFile(`${import.meta.dirname}/.gitignore`),
  {
    files: ['scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
    rules: { 'local/no-comments': 'error' },
  },
  {
    plugins: {
      local: {
        rules: {
          'no-comments': noComments,
          'no-case-colliding-modules': noCaseCollidingModules,
          'imports-first': importsFirst,
          'captured-api-rejections': capturedApiRejections,
          'no-middle-dot': noMiddleDot,
        },
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
      'local/imports-first': 'error',
      'local/no-middle-dot': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      'local/no-comments': 'error',
      'local/no-case-colliding-modules': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
        },
      ],
      'object-shorthand': ['error', 'always'],
      'no-useless-rename': 'error',
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
    },
  },
  ...importRestrictionGroups,
  ...browserAccessRestrictions,
  capturedRejectionRestriction,
  barrelReExportRestriction,
  exactRoleNameRestriction,
  jsxAttributeRestrictions,
  detailVariantComparisonRestriction,
  apiListResponseRestriction,
  {
    files: ['src/lib/api/types.ts'],
    rules: {
      'no-restricted-syntax': [
        ...apiListResponseRestriction.rules['no-restricted-syntax'],
        {
          selector: 'TSPropertySignature[key.name=/^(id|.*_id|detail_path)$/]',
          message: 'API identity uses slug fields and shared path builders.',
        },
        {
          selector: 'TSPropertySignature[key.value=/^(id|.*_id|detail_path)$/]',
          message: 'API identity uses slug fields and shared path builders.',
        },
      ],
    },
  },
  typeNamingRules,
  booleanNamingRules,
  ...apiPathRestrictions,
  eslintConfigPrettier,
])
