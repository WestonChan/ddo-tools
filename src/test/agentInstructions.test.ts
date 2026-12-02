import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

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

it('has one AGENTS.md per instructed folder, each linked from the root, and no CLAUDE.md', () => {
  const repoPaths = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '--deduplicate'],
    { encoding: 'utf8' },
  )
    .split('\n')
    .filter(Boolean)
  expect(
    agentInstructionProblems({ repoPaths, rootInstructions: readFileSync('AGENTS.md', 'utf8') }),
  ).toEqual([])
})
