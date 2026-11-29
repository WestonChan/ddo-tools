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
