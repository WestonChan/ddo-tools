import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'

interface AgentInstructionLayout {
  repoPaths: string[]
  rootInstructions: string
}

const rootInstructionsPath = 'AGENTS.md'

function isNamed(fileName: string, path: string): boolean {
  return path === fileName || path.endsWith(`/${fileName}`)
}

function agentInstructionProblems({
  repoPaths,
  rootInstructions,
}: AgentInstructionLayout): string[] {
  const problems: string[] = []
  const existingPaths = new Set(repoPaths)
  if (!existingPaths.has(rootInstructionsPath)) {
    problems.push(`${rootInstructionsPath} is missing at the repo root`)
  }
  for (const path of repoPaths.filter((repoPath) => isNamed('CLAUDE.md', repoPath))) {
    problems.push(`${path} exists; with a CLAUDE.md present, Claude Code stops reading AGENTS.md`)
  }
  const linkedPaths = new Set(
    [...rootInstructions.matchAll(/\]\(([^)\s]+)\)/g)]
      .map((match) => match[1])
      .filter((target) => isNamed(rootInstructionsPath, target)),
  )
  const nestedPaths = repoPaths.filter(
    (path) => isNamed(rootInstructionsPath, path) && path !== rootInstructionsPath,
  )
  for (const path of nestedPaths.filter((nestedPath) => !linkedPaths.has(nestedPath))) {
    problems.push(`${path} is not linked from the root ${rootInstructionsPath}`)
  }
  for (const path of [...linkedPaths].filter((linkedPath) => !existingPaths.has(linkedPath))) {
    problems.push(`the root ${rootInstructionsPath} links ${path}, which does not exist`)
  }
  return problems
}

const rootListingBothFiles = [
  '# DDO Tools',
  '- [`src/AGENTS.md`](src/AGENTS.md) — the frontend.',
  '- [`src/features/resources/AGENTS.md`](src/features/resources/AGENTS.md) — the browser.',
].join('\n')

const repoWithBothFiles = ['AGENTS.md', 'src/AGENTS.md', 'src/features/resources/AGENTS.md']

it('accepts a root file that links every nested AGENTS.md', () => {
  expect(
    agentInstructionProblems({
      repoPaths: repoWithBothFiles,
      rootInstructions: rootListingBothFiles,
    }),
  ).toEqual([])
})

it.each([
  ['a root CLAUDE.md', [...repoWithBothFiles, 'CLAUDE.md'], rootListingBothFiles],
  ['a nested CLAUDE.md', [...repoWithBothFiles, 'e2e/CLAUDE.md'], rootListingBothFiles],
  [
    'a nested AGENTS.md the root file does not link',
    [...repoWithBothFiles, 'e2e/AGENTS.md'],
    rootListingBothFiles,
  ],
  [
    'a nested AGENTS.md named only in prose, not linked',
    [...repoWithBothFiles, 'e2e/AGENTS.md'],
    `${rootListingBothFiles}\nSee e2e/AGENTS.md.`,
  ],
  [
    'a link to an AGENTS.md that does not exist',
    ['AGENTS.md', 'src/AGENTS.md'],
    rootListingBothFiles,
  ],
  [
    'no root AGENTS.md',
    ['src/AGENTS.md', 'src/features/resources/AGENTS.md'],
    rootListingBothFiles,
  ],
])('reports %s', (_, repoPaths, rootInstructions) => {
  expect(agentInstructionProblems({ repoPaths, rootInstructions })).not.toEqual([])
})

function invokeGit(repositoryFolder: string, arguments_: string[]): Buffer {
  return execFileSync('git', arguments_, {
    cwd: repositoryFolder,
    env: Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
    ),
  })
}

function repositoryAgentInstructionProblems(repositoryFolder: string): string[] {
  const repoPaths = invokeGit(repositoryFolder, [
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '--deduplicate',
  ])
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
  const rootInstructions = readFileSync(join(repositoryFolder, rootInstructionsPath), 'utf8')
  return agentInstructionProblems({ repoPaths, rootInstructions })
}

function createRepository(files: [string, string][]): string {
  const repositoryFolder = mkdtempSync(join(tmpdir(), 'agent-instructions-'))
  onTestFinished(() => rmSync(repositoryFolder, { recursive: true, force: true }))
  for (const [path, contents] of files) {
    const absolutePath = join(repositoryFolder, path)
    mkdirSync(dirname(absolutePath), { recursive: true })
    writeFileSync(absolutePath, contents)
  }
  invokeGit(repositoryFolder, ['init', '-q', '--template='])
  invokeGit(repositoryFolder, ['-c', 'core.excludesFile=/dev/null', 'add', '.'])
  return repositoryFolder
}

it('accepts a repository whose nested AGENTS.md is linked', () => {
  const repositoryFolder = createRepository([
    ['AGENTS.md', '[docs](docs/AGENTS.md)'],
    ['docs/AGENTS.md', 'Documentation instructions'],
  ])
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([])
})

it('has one AGENTS.md per instructed folder, each linked from the root, and no CLAUDE.md', () => {
  expect(repositoryAgentInstructionProblems(process.cwd())).toEqual([])
})
