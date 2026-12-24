import { ESLint, RuleTester, type Rule } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { noMiddleDot } from './no-middle-dot.js'

const DOT = String.fromCodePoint(0xb7)
const ESCAPE = '\\'
const ENTITY = '&'
const WRITTEN_FORMS = [
  DOT,
  ...['u00b7', 'u00B7', 'u{b7}', 'u{00B7}', 'xb7', 'xB7'].map((digits) => ESCAPE + digits),
  ...['middot;', '#183;', '#0183;', '#xb7;', '#XB7;', '#x00b7;'].map((name) => ENTITY + name),
]

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

tester.run('no-middle-dot', noMiddleDot as Rule.RuleModule, {
  valid: [
    "const facts = ['Half Elf', '18 Paladin / 2 Rogue']\n",
    `const quoted = '${ESCAPE}${ESCAPE}u00b7 ${ESCAPE}${ESCAPE}xb7'\n`,
    `const otherCharacter = '${ESCAPE}u00b8 ${ESCAPE}u{b70} &#1830; &#39;'\n`,
    'const codePoint = 0xb7\n',
  ],
  invalid: [
    ...WRITTEN_FORMS.flatMap((form) => [
      { code: `const text = 'Race ${form} class'\n`, errors: [{ messageId: 'noMiddleDot' }] },
      {
        code: `const row = <p title="Race ${form} class" />\n`,
        errors: [{ messageId: 'noMiddleDot' }],
      },
      { code: `const text = \`Race ${form} class\`\n`, errors: [{ messageId: 'noMiddleDot' }] },
      { code: `const separator = /${form}/\n`, errors: [{ messageId: 'noMiddleDot' }] },
      { code: `const race = 1 // race ${form} class\n`, errors: [{ messageId: 'noMiddleDot' }] },
    ]),
    {
      code: `const row = <p>Race ${ENTITY}middot; class {'a'} ${DOT}</p>\n`,
      errors: [{ messageId: 'noMiddleDot' }, { messageId: 'noMiddleDot' }],
    },
    {
      code: `const first = 1\nconst text = '${ESCAPE}${ESCAPE}${ESCAPE}u00b7 ${DOT}'\n`,
      errors: [
        { messageId: 'noMiddleDot', line: 2, column: 15 },
        { messageId: 'noMiddleDot', line: 2, column: 24 },
      ],
    },
  ],
})

describe('the project configuration', () => {
  const eslint = new ESLint()

  it.each([
    'src/app/AppNavBar.tsx',
    'src/features/character/utils.test.ts',
    'e2e/landing.spec.ts',
    'scripts/verify.mjs',
    'eslint-rules/no-middle-dot.js',
    'eslint-rules/no-middle-dot.test.ts',
    'eslint.config.js',
    'stylelint.config.mjs',
    'vite.config.ts',
  ])('rejects a middle dot in %s', async (path) => {
    const { rules, linterOptions } = await eslint.calculateConfigForFile(path)
    expect(rules['local/no-middle-dot']).toEqual([2])
    expect(linterOptions.reportUnusedDisableDirectives).toBe(2)
  })
})
