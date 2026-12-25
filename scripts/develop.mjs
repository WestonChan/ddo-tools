import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { selectNodeRuntime } from './node-runtime.mjs'
import { checkApi, checkPublishedCopy } from './api-preflight.mjs'

selectNodeRuntime()
const { values } = parseArgs({
  options: {
    api: { type: 'string' },
    'api-commit': { type: 'string' },
    port: { type: 'string' },
    test: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
})
if (values.help) {
  console.log(
    'Usage: npm run dev:ready -- [--api URL] [--api-commit SHA] [--port PORT]\nSelect the project Node version, check the published copy of the game data or the API at --api, warm lazy views and start an isolated dev server. Port 0 chooses an unused port.',
  )
} else {
  const { glob } = await import('node:fs/promises')
  const { loadEnv } = await import('vite')
  const { startDevelopmentServer } = await import('./development-server.mjs')
  const { browserFonts } = await import('./browser-fonts.mjs')
  const { capturedApi } = await import('./captured-api.mjs')
  const port = Number(values.port ?? (values.test ? (process.env.DDO_E2E_PORT ?? '5181') : '0'))
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error(`Invalid port: ${values.port}`)
  if (values.api) process.env.VITE_API_URL = values.api
  if (values.test) process.env.VITE_API_URL = `http://127.0.0.1:${port}`
  else {
    const { VITE_API_URL: apiOrigin } = loadEnv('development', process.cwd(), 'VITE_')
    if (apiOrigin) await reportApi(apiOrigin)
    else await reportPublishedCopy()
  }
  const modules = ['/src/main.tsx']
  for await (const file of glob('src/features/**/lazyViews.ts')) modules.push(`/${file}`)
  const server = await startDevelopmentServer(
    {
      configLoader: 'runner',
      server: { host: '127.0.0.1', port, strictPort: true },
      plugins: values.test ? [browserFonts, capturedApi] : [],
    },
    modules,
  )
  server.printUrls()
  console.log(`Ready: ${modules.length} entry modules warmed`)
  const close = async () => {
    await server.close()
    process.exit(0)
  }
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}

async function reportApi(origin) {
  const specification = JSON.parse(
    await readFile(new URL('../src/lib/api/openapi/v1.json', import.meta.url), 'utf8'),
  )
  const minimumSchema =
    specification.paths['/v1/version'].get.responses['200'].content['application/json'].example
      .schema_version
  const version = await checkApi(origin, minimumSchema, values['api-commit'])
  console.log(
    `API ready: ${origin} — schema ${version.schema_version}, commit ${version.api_commit ?? 'unspecified'}, dataset ${version.dataset.upstream_sha}`,
  )
}

async function reportPublishedCopy() {
  const { PUBLISHED_COPY_ADDRESS, READABLE_ANSWER_SHAPES } =
    await import('../src/lib/browserCopy/readableCopy.ts')
  const published = await checkPublishedCopy(
    PUBLISHED_COPY_ADDRESS,
    READABLE_ANSWER_SHAPES,
    values['api-commit'],
  )
  console.log(
    `Published game data ready: commit ${published.api_commit}, data of ${published.dataset.built_at}`,
  )
}
