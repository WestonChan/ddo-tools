import stylelint from 'stylelint'
import { expect, it } from 'vitest'

async function scrollMarginWarnings(selector: string, codeFilename: string): Promise<string[]> {
  const { results } = await stylelint.lint({
    code: `${selector} {\n  scroll-margin-top: var(--space-1);\n}\n`,
    codeFilename,
    configFile: 'stylelint.config.mjs',
  })
  return results[0].warnings.map(({ rule }) => rule)
}

it.each([
  [':where(:focus-visible)', []],
  [':focus-visible', ['rule-selector-property-disallowed-list']],
  [':where(.app) :focus-visible', ['rule-selector-property-disallowed-list']],
])('checks the weight of a global scroll margin on %s', async (selector, warnings) => {
  expect(await scrollMarginWarnings(selector, 'src/index.css')).toEqual(warnings)
})

it('leaves a component’s own scroll margin alone', async () => {
  expect(await scrollMarginWarnings('.row', 'src/components/Row.css')).toEqual([])
})
