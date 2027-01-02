import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveConfig } from 'vite'

for (const isPreview of [false, true]) {
  test(`the ${isPreview ? 'preview' : 'development'} server has no proxy`, async () => {
    const mode = isPreview ? 'production' : 'development'
    const config = await resolveConfig(
      { configLoader: 'runner', logLevel: 'silent' },
      'serve',
      mode,
      mode,
      isPreview,
    )
    const { proxy } = isPreview ? config.preview : config.server
    assert.deepEqual(Object.keys(proxy ?? {}), [])
  })
}
