import { build, preview } from 'vite'
import { selectNodeRuntime } from './node-runtime.mjs'
import { capturedApi } from './captured-api.mjs'

selectNodeRuntime()
process.env.VITE_API_URL = ''
const outDir = '.verification/browser-copy-site'
await build({ build: { outDir, emptyOutDir: true }, logLevel: 'warn' })
const server = await preview({
  build: { outDir },
  plugins: [capturedApi],
  preview: { host: '127.0.0.1', port: Number(process.env.DDO_E2E_PORT), strictPort: true },
})
server.printUrls()
