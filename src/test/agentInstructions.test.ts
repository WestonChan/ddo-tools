import { isUtf8 } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'

interface AgentInstructionLayout {
  repoPaths: string[]
  rootInstructions: string
}

const rootInstructionsPath = 'AGENTS.md'
const generatedRootFolders = ['node_modules', 'dist', 'build']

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

function listedPaths(repositoryFolder: string, selection: string[]): string[] {
  const listing = invokeGit(repositoryFolder, [
    'ls-files',
    '-z',
    '--exclude-standard',
    ...selection,
  ])
  if (!isUtf8(listing)) throw new Error('git ls-files returned paths that are not valid UTF-8')
  return listing.toString('utf8').split('\0').filter(Boolean)
}

function ignoredClaudePaths(repositoryFolder: string): string[] {
  return listedPaths(repositoryFolder, [
    '--others',
    '--ignored',
    '--',
    ':(glob)**/CLAUDE.md',
    ...generatedRootFolders.map((folder) => `:(exclude)${folder}`),
  ])
}

function repositoryAgentInstructionProblems(repositoryFolder: string): string[] {
  const repoPaths = [
    ...listedPaths(repositoryFolder, ['--cached', '--others', '--deduplicate']),
    ...ignoredClaudePaths(repositoryFolder),
  ].filter((path) => {
    try {
      lstatSync(join(repositoryFolder, path))
      return true
    } catch {
      return false
    }
  })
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

it('reports a linked AGENTS.md deleted without staging', () => {
  const repositoryFolder = createRepository([
    ['AGENTS.md', '[docs](docs/AGENTS.md)'],
    ['docs/AGENTS.md', 'Documentation instructions'],
  ])
  rmSync(join(repositoryFolder, 'docs/AGENTS.md'))
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([
    'the root AGENTS.md links docs/AGENTS.md, which does not exist',
  ])
})

it('ignores a tracked CLAUDE.md deleted without staging', () => {
  const repositoryFolder = createRepository([
    ['AGENTS.md', 'Root instructions'],
    ['docs/CLAUDE.md', 'Documentation instructions'],
  ])
  rmSync(join(repositoryFolder, 'docs/CLAUDE.md'))
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([])
})

it('reports CLAUDE.md under a non-ASCII folder with its plain path', () => {
  const claudePath = 'docs/caf\u00e9/CLAUDE.md'
  const repositoryFolder = createRepository([
    ['AGENTS.md', 'Root instructions'],
    [claudePath, 'Documentation instructions'],
  ])
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([
    `${claudePath} exists; with a CLAUDE.md present, Claude Code stops reading AGENTS.md`,
  ])
})

it('reports a linked AGENTS.md whose folder was replaced by a file', () => {
  const repositoryFolder = createRepository([
    ['AGENTS.md', '[docs](docs/AGENTS.md)'],
    ['docs/AGENTS.md', 'Documentation instructions'],
  ])
  rmSync(join(repositoryFolder, 'docs'), { recursive: true })
  writeFileSync(join(repositoryFolder, 'docs'), 'A file replaced the folder')
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([
    'the root AGENTS.md links docs/AGENTS.md, which does not exist',
  ])
})

it('reports a dangling CLAUDE.md symlink', () => {
  const repositoryFolder = createRepository([
    ['AGENTS.md', 'Root instructions'],
    ['docs/CLAUDE.md', 'Documentation instructions'],
  ])
  const claudePath = join(repositoryFolder, 'docs/CLAUDE.md')
  rmSync(claudePath)
  symlinkSync('missing.md', claudePath)
  invokeGit(repositoryFolder, ['-c', 'core.excludesFile=/dev/null', 'add', '.'])
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([
    'docs/CLAUDE.md exists; with a CLAUDE.md present, Claude Code stops reading AGENTS.md',
  ])
})

it.each([
  ['at the root', '/CLAUDE.md', 'CLAUDE.md'],
  ['by its own name', 'CLAUDE.md', 'docs/CLAUDE.md'],
  ['through its folder', '.claude/', '.claude/CLAUDE.md'],
  ['in a source folder named like a build folder', 'CLAUDE.md', 'src/build/CLAUDE.md'],
])('reports a CLAUDE.md ignored %s', (_, ignorePattern, claudePath) => {
  const repositoryFolder = createRepository([
    ['.gitignore', ignorePattern],
    ['AGENTS.md', 'Root instructions'],
    [claudePath, 'Ignored instructions'],
  ])
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([
    `${claudePath} exists; with a CLAUDE.md present, Claude Code stops reading AGENTS.md`,
  ])
})

it.each(generatedRootFolders)('accepts a CLAUDE.md in the ignored %s folder', (generatedFolder) => {
  const repositoryFolder = createRepository([
    ['.gitignore', `/${generatedFolder}`],
    ['AGENTS.md', 'Root instructions'],
    [`${generatedFolder}/package/CLAUDE.md`, 'Instructions of a dependency'],
  ])
  expect(repositoryAgentInstructionProblems(repositoryFolder)).toEqual([])
})

it('has one AGENTS.md per instructed folder, each linked from the root, and no CLAUDE.md', () => {
  expect(repositoryAgentInstructionProblems(process.cwd())).toEqual([])
})
