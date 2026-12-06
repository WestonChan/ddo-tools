import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { format, resolveConfig } from 'prettier'

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
const stylesheet = html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)?.[1]
if (!stylesheet) throw new Error('The page has no Google Fonts stylesheet')
const userAgent =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
const directory = new URL('../e2e/fonts/', import.meta.url)
await mkdir(directory, { recursive: true })

async function download(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': userAgent },
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`${response.status}: ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

let css = (await download(stylesheet)).toString('utf8')
const assets = []
for (const url of new Set(
  [...css.matchAll(/url\((https:\/\/[^)]+)\)/g)].map((match) => match[1]),
)) {
  const body = await download(url)
  const file = basename(new URL(url).pathname)
  await writeFile(new URL(file, directory), body)
  assets.push({ url, file, sha256: createHash('sha256').update(body).digest('hex') })
  css = css.replaceAll(url, `./${file}`)
}
for (const family of ['imfelldwpicasc', 'jetbrainsmono', 'sourcesans3']) {
  const url = `https://raw.githubusercontent.com/google/fonts/main/ofl/${family}/OFL.txt`
  const license = (await download(url))
    .toString('utf8')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
  await writeFile(new URL(`${family}-OFL.txt`, directory), license)
}
await writeFile(
  new URL('google-fonts.css', directory),
  await format(css.replace(/\/\*[\s\S]*?\*\//g, ''), {
    ...(await resolveConfig('e2e/fonts/google-fonts.css')),
    parser: 'css',
  }),
)
await writeFile(
  new URL('manifest.json', directory),
  `${JSON.stringify({ stylesheet, userAgent, assets }, null, 2)}\n`,
)
console.log(`Captured ${assets.length} font assets and their licenses in e2e/fonts`)
