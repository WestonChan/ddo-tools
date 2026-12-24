import stylelint from 'stylelint'
import { expect, it } from 'vitest'

const DOT = String.fromCodePoint(0xb7)
const ESCAPE = '\\'

async function middleDotWarnings(css: string): Promise<{ line: number; column: number }[]> {
  const { results } = await stylelint.lint({ code: css, configFile: 'stylelint.config.mjs' })
  return results[0].warnings
    .filter((warning) => warning.rule === 'ddo/no-middle-dot')
    .map(({ line, column }) => ({ line, column }))
}

it.each([DOT, ...['b7', 'B7', '00b7', '0000b7', '0000b7a'].map((digits) => ESCAPE + digits)])(
  'rejects a middle dot written as %s in a stylesheet',
  async (form) => {
    expect(await middleDotWarnings(`.fact::before {\n  content: ' ${form} ';\n}\n`)).toEqual([
      { line: 2, column: 14 },
    ])
  },
)

it.each(["', '", `'${ESCAPE}b7a'`, `'${ESCAPE}b70'`, `'${ESCAPE}${ESCAPE}b7'`])(
  'accepts content: %s',
  async (content) => {
    expect(await middleDotWarnings(`.fact::before {\n  content: ${content};\n}\n`)).toEqual([])
  },
)

it('rejects a middle dot in a selector', async () => {
  expect(await middleDotWarnings(`.row[title='a ${DOT} b'] {\n  color: inherit;\n}\n`)).toEqual([
    { line: 1, column: 15 },
  ])
})
