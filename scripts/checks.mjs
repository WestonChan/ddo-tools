import { spawn, spawnSync, execFileSync } from 'node:child_process'
import { open, mkdir, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

async function stopProcessTree(child) {
  if (!child.pid) return
  const hasTreeEnded = () => {
    if (process.platform === 'win32') return false
    const { status, stdout } = spawnSync('ps', ['-A', '-o', 'pgid=', '-o', 'stat='], {
      encoding: 'utf8',
    })
    if (status !== 0) return false
    return stdout.split('\n').every((line) => {
      const [groupId, state] = line.trim().split(/\s+/)
      return Number(groupId) !== child.pid || state?.startsWith('Z')
    })
  }
  const signalTree = (signalName) => {
    try {
      if (process.platform === 'win32') return child.kill(signalName)
      process.kill(-child.pid, signalName)
      return true
    } catch (error) {
      if (error.code === 'ESRCH') return false
      if (error.code === 'EPERM') return !hasTreeEnded()
      throw error
    }
  }
  if (!signalTree('SIGTERM')) return
  const deadline = Date.now() + 5000
  while (signalTree(0) && !hasTreeEnded()) {
    if (Date.now() >= deadline) {
      signalTree('SIGKILL')
      return
    }
    await wait(50)
  }
}

function validateChecks(checks) {
  if (!checks.length) throw new Error('No checks were selected')
  const names = new Set()
  for (const check of checks) {
    if (!/^[a-z][a-z0-9-]*$/.test(check.name) || names.has(check.name) || !check.command?.length) {
      throw new Error(`Invalid or duplicate check: ${check.name}`)
    }
    for (const dependency of check.dependsOn ?? []) {
      if (!names.has(dependency)) throw new Error(`Unknown or forward dependency: ${dependency}`)
    }
    names.add(check.name)
  }
}

export function selectedChecks({ hasBrowserSuites }) {
  return [
    { name: 'lint', command: ['npm', 'run', 'lint'] },
    { name: 'unit', command: ['npm', 'run', 'test'] },
    { name: 'build', command: ['npm', 'run', 'build'] },
    ...(hasBrowserSuites
      ? [
          { name: 'browser', command: ['npm', 'run', 'test:e2e'], dependsOn: ['build'] },
          { name: 'browser-copy', command: ['npm', 'run', 'test:e2e:copy'], dependsOn: ['build'] },
        ]
      : []),
  ]
}

async function writeReport(out, report) {
  const destination = join(out, 'report.json')
  await writeFile(`${destination}.tmp`, `${JSON.stringify(report, null, 2)}\n`)
  await rename(`${destination}.tmp`, destination)
}

async function executeCheck(check, root, out, signal) {
  const started = performance.now()
  const log = await open(join(out, `${check.name}.log`), 'w')
  try {
    const exitCode = await new Promise((resolve) => {
      const child = spawn(check.command[0], check.command.slice(1), {
        cwd: root,
        stdio: ['ignore', log.fd, log.fd],
        detached: process.platform !== 'win32',
      })
      let spawnError
      let termination
      const terminate = () => {
        termination ??= stopProcessTree(child)
      }
      signal?.addEventListener('abort', terminate, { once: true })
      if (signal?.aborted) terminate()
      child.once('error', (error) => {
        spawnError = error
      })
      child.once('close', async (code) => {
        signal?.removeEventListener('abort', terminate)
        await termination
        if (spawnError) await log.write(`${spawnError.message}\n`)
        resolve(code ?? -1)
      })
    })
    return {
      ...check,
      status: signal?.aborted ? 'cancelled' : exitCode === 0 ? 'passed' : 'failed',
      exitCode,
      durationMs: Math.round(performance.now() - started),
    }
  } finally {
    await log.close()
  }
}

export async function verifyChecks({ root, out, checks, signal }) {
  validateChecks(checks)
  await mkdir(out, { recursive: true })
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim()
  const workingTree = execFileSync('git', ['status', '--short'], {
    cwd: root,
    encoding: 'utf8',
  }).trim()
  const report = {
    revision,
    workingTree,
    node: process.version,
    startedAt: new Date().toISOString(),
    status: 'running',
    checks: [],
  }
  await writeReport(out, report)
  for (const check of checks) {
    const hasFailedDependency = (check.dependsOn ?? []).some(
      (name) => report.checks.find((checked) => checked.name === name)?.status !== 'passed',
    )
    report.checks.push({ ...check, status: 'running', exitCode: null, durationMs: 0 })
    await writeReport(out, report)
    const checked =
      signal?.aborted || hasFailedDependency
        ? {
            ...check,
            status: signal?.aborted ? 'cancelled' : 'blocked',
            exitCode: null,
            durationMs: 0,
          }
        : await executeCheck(check, root, out, signal)
    report.checks[report.checks.length - 1] = checked
    await writeReport(out, report)
    console.log(
      `${checked.status}: ${check.name} (${(checked.durationMs / 1000).toFixed(2)}s) — ${join(out, `${check.name}.log`)}`,
    )
  }
  report.status = report.checks.every(({ status }) => status === 'passed') ? 'passed' : 'failed'
  report.completedAt = new Date().toISOString()
  await writeReport(out, report)
  return report
}
