import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { browserFonts } from './browser-fonts.mjs'

test('browser tests use the page fonts without external font requests', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const rewritten = await browserFonts.transformIndexHtml(html)
  assert.ok(rewritten.includes('/e2e/fonts/google-fonts.css'))
  assert.doesNotMatch(rewritten, /https:\/\/fonts\./)
  const directory = new URL('../e2e/fonts/', import.meta.url)
  const manifest = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'))
  const css = await readFile(new URL('google-fonts.css', directory), 'utf8')
  assert.doesNotMatch(css, /https?:/)
  for (const asset of manifest.assets) {
    assert.ok(css.includes(`./${asset.file}`))
    const body = await readFile(new URL(asset.file, directory))
    assert.equal(createHash('sha256').update(body).digest('hex'), asset.sha256)
  }
})
