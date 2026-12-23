import { expect, it } from 'vitest'
import { linesOfEachJob, readWorkflows } from './workflowJobs'

function workflowJobsWithoutTimeLimit(workflowText: string): string[] {
  const linesByJobName = linesOfEachJob(workflowText)
  if (linesByJobName.size === 0) return ['(no jobs found)']
  return [...linesByJobName]
    .filter(
      ([, jobLines]) =>
        !jobLines.some((line) => /^ {4}timeout-minutes: [1-9]\d*\s*(#.*)?$/.test(line)),
    )
    .map(([jobName]) => jobName)
}

function workflowWithLintJob(...jobLines: string[]): string {
  return ['name: CI', 'jobs:', '  lint:', ...jobLines].join('\n')
}

it.each([
  ['no limit', ['    steps:', '      - run: npm ci']],
  [
    'a limit on one step only',
    ['    steps:', '      - run: npm ci', '        timeout-minutes: 10'],
  ],
  ['a commented-out limit', ['    # timeout-minutes: 10', '    steps:', '      - run: npm ci']],
  ['a limit of zero', ['    timeout-minutes: 0', '    steps:', '      - run: npm ci']],
])('names a job with %s', (_, jobLines) => {
  expect(workflowJobsWithoutTimeLimit(workflowWithLintJob(...jobLines))).toEqual(['lint'])
})

it('accepts a job with its own limit', () => {
  const workflowText = workflowWithLintJob('    timeout-minutes: 10', '    steps:')
  expect(workflowJobsWithoutTimeLimit(workflowText)).toEqual([])
})

it('gives every job in every CI workflow a time limit', () => {
  const workflows = readWorkflows()
  expect(workflows.length).toBeGreaterThan(0)
  for (const { fileName, workflowText } of workflows) {
    expect(workflowJobsWithoutTimeLimit(workflowText), fileName).toEqual([])
  }
})
