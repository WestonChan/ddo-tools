import stylelint from 'stylelint'
import { expect, it } from 'vitest'

it.each(['padding', 'margin', 'gap'])(
  'accepts only declared detail lines in %s and spacing calculations',
  async (property) => {
    for (const token of [
      '--detail-name-start',
      '--detail-choice-line-indent',
      '--detail-end-gutter',
      '--detail-surface-bleed',
      '--detail-unknown-line',
    ]) {
      for (const value of [`var(${token})`, `calc(var(${token}) + var(--space-1))`]) {
        const result = await stylelint.lint({
          code: `.row { ${property}: ${value}; }`,
          configFile: 'stylelint.config.mjs',
        })
        expect(result.results[0].warnings, `${property}: ${value}`).toHaveLength(
          token === '--detail-unknown-line' ? 1 : 0,
        )
      }
    }
  },
)

it.each([
  ['--linked-name-row-gap', true],
  ['--unrecognised-row-gap', false],
] as const)('checks %s against the spacing token allowlist', async (token, isAllowed) => {
  const result = await stylelint.lint({
    code: `.cost-block { margin-top: var(${token}); }`,
    configFile: 'stylelint.config.mjs',
  })
  expect(result.results[0].warnings).toHaveLength(isAllowed ? 0 : 1)
  if (!isAllowed)
    expect(result.results[0].warnings[0].rule).toBe('declaration-property-value-allowed-list')
})

it.each([
  ['padding', '--hover-card-row-padding', true],
  ['padding', '--unrecognised-padding', false],
  ['gap', '--hover-card-row-gap', true],
  ['gap', '--unrecognised-gap', false],
  ['font-size', '--hover-card-row-font-size', true],
  ['font-size', '--unrecognised-font-size', false],
] as const)('checks %s: %s against the compact row tokens', async (property, token, isAllowed) => {
  const result = await stylelint.lint({
    code: `.row { ${property}: var(${token}); }`,
    configFile: 'stylelint.config.mjs',
  })
  expect(result.results[0].warnings).toHaveLength(isAllowed ? 0 : 1)
})
