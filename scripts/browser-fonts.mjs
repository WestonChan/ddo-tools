import { readFile } from 'node:fs/promises'

export const browserFonts = {
  name: 'captured-browser-fonts',
  async transformIndexHtml(html) {
    const manifest = JSON.parse(
      await readFile(new URL('../e2e/fonts/manifest.json', import.meta.url), 'utf8'),
    )
    if (!html.includes(`href="${manifest.stylesheet}"`))
      throw new Error('The page fonts changed; run node scripts/capture-browser-fonts.mjs')
    return html
      .replace(manifest.stylesheet, '/e2e/fonts/google-fonts.css')
      .replace(
        /<link rel="preconnect" href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"[^>]*>/g,
        '',
      )
  },
}
