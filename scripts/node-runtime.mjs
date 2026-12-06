import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export function selectNodeRuntime() {
  const major = readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim()
  if (!/^\d+$/.test(major)) throw new Error('.nvmrc must contain one Node major')
  if (process.versions.node.split('.')[0] === major) return
  if (process.env.DDO_NODE_SELECTED)
    throw new Error(`Expected Node ${major}, received ${process.version}`)
  console.log(`Selecting Node ${major} from .nvmrc`)
  const child = spawnSync(
    'npx',
    ['--yes', '--package', `node@${major}`, '--', 'node', ...process.argv.slice(1)],
    {
      stdio: 'inherit',
      env: { ...process.env, DDO_NODE_SELECTED: '1' },
    },
  )
  if (child.error) throw child.error
  process.exit(child.status ?? 1)
}
