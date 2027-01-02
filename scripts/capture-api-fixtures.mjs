import { manifest } from './api-captures.mjs'
import { format, resolveConfig } from 'prettier'
import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'

const captures = Object.entries(manifest).map(([file, capture]) => {
  const { path, status } = typeof capture === 'string' ? { path: capture, status: 200 } : capture
  const isSpecification = path.endsWith('/openapi.json')
  const isValidDestination = isSpecification
    ? file.startsWith('src/lib/api/openapi/')
    : file.includes('/fixtures/')
  if (!isValidDestination) throw new Error(`Invalid capture placement: ${file} ← ${path}`)
  return { file, path, status, isSpecification }
})

const { values } = parseArgs({
  options: {
    api: { type: 'string' },
    file: { type: 'string', multiple: true },
  },
})
if (!values.api)
  throw new Error(
    'An API address is required. Run node scripts/capture-api-fixtures.mjs --api http://127.0.0.1:8089',
  )
for (const file of values.file ?? []) {
  if (!Object.hasOwn(manifest, file)) throw new Error(`Unknown capture: ${file}`)
}
for (const { file, path, status, isSpecification } of captures) {
  if (values.file && !values.file.includes(file)) continue
  const response = await fetch(new URL(path, values.api))
  if (response.status !== status) {
    throw new Error(`${path}: expected HTTP ${status}, received ${response.status}`)
  }
  const body = await response.text()
  JSON.parse(body)
  await writeFile(
    new URL(`../${file}`, import.meta.url),
    isSpecification ? await format(body, { ...(await resolveConfig(file)), parser: 'json' }) : body,
  )
  console.info(`${file} ← ${response.url}`)
}
