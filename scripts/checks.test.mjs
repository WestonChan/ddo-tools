import assert from 'node:assert/strict'
import { ChildProcess, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { selectedChecks, verifyChecks } from './checks.mjs'

async function temporaryReport(testContext) {
  const directory = await mkdtemp(join(tmpdir(), 'ddo-verification-'))
  testContext.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}

const nodeCheck = (name, script, dependsOn = []) => ({
  name,
  command: [process.execPath, '-e', script],
  dependsOn,
})

function processState(pid) {
  const { error, stdout } = spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], {
    encoding: 'utf8',
  })
  if (error) throw error
  return stdout.trim()
}

function isProcessRunning(pid) {
  const state = processState(pid)
  return state !== '' && !state.startsWith('Z')
}

function killIfRunning(pid) {
  if (!pid || (process.platform !== 'win32' && !isProcessRunning(pid))) return
  try {
    process.kill(pid, 'SIGKILL')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

async function hasProcessStoppedWithin(limitMs, pid) {
  const deadline = Date.now() + limitMs
  while (isProcessRunning(pid)) {
    if (Date.now() >= deadline) return false
    await wait(20)
  }
  return true
}

const processTimeoutMs = 10_000

async function startCheckTree(context, checks) {
  const controller = new AbortController()
  let pending
  let pids
  context.after(async () => {
    if (!pending) return
    controller.abort()
    try {
      await context.waitFor(() => pending, { timeout: processTimeoutMs })
    } finally {
      const knownPids = pids ?? (await loggedPids().catch(() => []))
      for (const pid of knownPids) killIfRunning(pid)
    }
  })
  const out = await temporaryReport(context)
  const loggedPids = async () => {
    const output = await readFile(join(out, `${checks[0].name}.log`), 'utf8')
    assert.match(output, /^\d+( \d+)*\n$/)
    return output.trim().split(' ').map(Number)
  }
  pending = verifyChecks({ root: process.cwd(), out, signal: controller.signal, checks })
  pids = await context.waitFor(loggedPids, { timeout: processTimeoutMs })
  return { controller, pending, pids }
}

test('records exit status and output, blocks dependents and still runs independent checks', async (context) => {
  const out = await temporaryReport(context)
  const report = await verifyChecks({
    root: process.cwd(),
    out,
    checks: [
      nodeCheck('failure', 'console.error("specific failure"); process.exit(3)'),
      nodeCheck('dependent', 'throw new Error("must not run")', ['failure']),
      nodeCheck('independent', 'console.log("still checked")'),
    ],
  })
  assert.equal(report.status, 'failed')
  assert.deepEqual(
    report.checks.map(({ status }) => status),
    ['failed', 'blocked', 'passed'],
  )
  assert.equal(report.checks[0].exitCode, 3)
  assert.match(await readFile(join(out, 'failure.log'), 'utf8'), /specific failure/)
  assert.match(await readFile(join(out, 'independent.log'), 'utf8'), /still checked/)
  assert.deepEqual(JSON.parse(await readFile(join(out, 'report.json'), 'utf8')), report)
  assert.match(report.revision, /^[a-f0-9]{40}$/)
  assert.ok(report.checks.every(({ durationMs }) => durationMs >= 0))
})

test('a missing executable becomes a failed check with a diagnostic', async (context) => {
  const out = await temporaryReport(context)
  const report = await verifyChecks({
    root: process.cwd(),
    out,
    checks: [{ name: 'missing', command: ['/no/such/ddo-command'] }],
  })
  assert.equal(report.status, 'failed')
  assert.match(await readFile(join(out, 'missing.log'), 'utf8'), /ENOENT/)
})

test('rejects invalid dependencies and unsafe log names before starting commands', async (context) => {
  const out = await temporaryReport(context)
  for (const checks of [
    [nodeCheck('../escape', '')],
    [nodeCheck('one', '', ['absent'])],
    [nodeCheck('same', ''), nodeCheck('same', '')],
    [],
  ]) {
    await assert.rejects(verifyChecks({ root: process.cwd(), out, checks }), /check|dependenc/i)
  }
})

test('a cancelled run records failure and does not start its next check', async (context) => {
  const out = await temporaryReport(context)
  const controller = new AbortController()
  controller.abort()
  const report = await verifyChecks({
    root: process.cwd(),
    out,
    signal: controller.signal,
    checks: [nodeCheck('first', ''), nodeCheck('second', '')],
  })
  assert.equal(report.status, 'failed')
  assert.ok(report.checks.every(({ status }) => status === 'cancelled'))
})

test('cancellation keeps polling after EPERM on SIGTERM and the first poll', async (context) => {
  const {
    controller,
    pending,
    pids: [checkPid],
  } = await startCheckTree(context, [
    nodeCheck('live', 'console.log(process.pid); setTimeout(() => {}, 30000)'),
  ])
  assert.ok(process.kill(checkPid, 0))
  const signalTarget = process.platform === 'win32' ? ChildProcess.prototype : process
  const { kill } = signalTarget
  const signals = []
  context.mock.method(signalTarget, 'kill', function (...args) {
    if (args[0] === -checkPid || this.pid === checkPid) {
      signals.push(args.at(-1))
      if (signals.length <= 2) throw Object.assign(new Error('kill EPERM'), { code: 'EPERM' })
    }
    return kill.apply(this, args)
  })
  const started = Date.now()
  controller.abort()
  const report = await pending
  assert.ok(Date.now() - started >= 5000)
  assert.deepEqual(signals.slice(0, 3), ['SIGTERM', 0, 0])
  assert.equal(signals.at(-1), 'SIGKILL')
  assert.equal(report.checks[0].status, 'cancelled')
  assert.throws(() => process.kill(checkPid, 0), { code: 'ESRCH' })
})

test(
  'cancellation terminates descendants even after their parent exits',
  { skip: process.platform === 'win32' },
  async (context) => {
    const descendant =
      'process.on("SIGTERM", () => {}); console.log(process.pid); setInterval(() => {}, 1000)'
    const {
      controller,
      pending,
      pids: [descendantPid],
    } = await startCheckTree(context, [
      nodeCheck(
        'parent',
        `require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(descendant)}], { stdio: 'inherit' }); setInterval(() => {}, 1000)`,
      ),
      nodeCheck('next', 'throw new Error("must not run")'),
    ])
    assert.ok(descendantPid, 'the descendant must be ready before cancellation')
    assert.ok(isProcessRunning(descendantPid), 'the descendant must be running before cancellation')
    controller.abort()
    const report = await pending
    assert.deepEqual(
      report.checks.map(({ status }) => status),
      ['cancelled', 'cancelled'],
    )
    assert.ok(
      await hasProcessStoppedWithin(1000, descendantPid),
      'the descendant must not be running after cancellation',
    )
  },
)

for (const hasLiveSibling of [false, true]) {
  test(
    hasLiveSibling
      ? 'cancellation waits for a live descendant beside a zombie before forcing it to stop'
      : 'cancellation returns promptly when only a zombie remains',
    { skip: process.platform === 'win32' },
    async (context) => {
      const script = `
        if (fork // die $!) { sleep 30; exit }
        my $zombie = fork // die $!;
        exit unless $zombie;
        my $sibling = 0;
        if (shift) {
          $SIG{TERM} = 'IGNORE';
          $sibling = fork // die $!;
          unless ($sibling) { sleep 30; exit }
        }
        POSIX::setsid() or die $!;
        $| = 1;
        print "$$ $zombie $sibling\\n";
        sleep 30;
      `
      const {
        controller,
        pending,
        pids: [, zombiePid, siblingPid],
      } = await startCheckTree(context, [
        { name: 'tree', command: ['perl', '-MPOSIX', '-e', script, hasLiveSibling ? '1' : '0'] },
      ])
      await context.waitFor(() => assert.match(processState(zombiePid), /^Z/), {
        timeout: processTimeoutMs,
      })
      if (hasLiveSibling) assert.ok(isProcessRunning(siblingPid))
      const started = Date.now()
      controller.abort()
      const report = await pending
      const elapsedMs = Date.now() - started
      assert.equal(report.checks[0].status, 'cancelled')
      assert.match(processState(zombiePid), /^Z/)
      if (hasLiveSibling) {
        assert.ok(elapsedMs >= 5000, `forced termination after ${elapsedMs} ms`)
        assert.ok(await hasProcessStoppedWithin(1000, siblingPid))
      } else {
        assert.ok(elapsedMs < 2000, `cancellation took ${elapsedMs} ms`)
      }
    },
  )
}

test('the browser option runs every browser suite of package.json as a check of its own', async () => {
  const { scripts } = JSON.parse(await readFile('package.json', 'utf8'))
  const browserSuites = Object.keys(scripts).filter((name) => name.startsWith('test:e2e'))
  const commandsOf = (checks) => checks.map(({ command }) => command.join(' '))
  const withoutBrowser = commandsOf(selectedChecks({ hasBrowserSuites: false }))
  const withBrowser = commandsOf(selectedChecks({ hasBrowserSuites: true }))
  assert.deepEqual(withoutBrowser, ['npm run lint', 'npm run test', 'npm run build'])
  assert.deepEqual(withBrowser, [
    ...withoutBrowser,
    ...browserSuites.map((name) => `npm run ${name}`),
  ])
  assert.ok(browserSuites.length > 1)
})
