import stylelint from 'stylelint'
import { expect, it } from 'vitest'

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
