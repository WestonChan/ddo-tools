import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

interface Workflow {
  fileName: string
  workflowText: string
}

export function readWorkflows(): Workflow[] {
  return readdirSync('.github/workflows')
    .filter((fileName) => /\.ya?ml$/.test(fileName))
    .map((fileName) => ({
      fileName,
      workflowText: readFileSync(join('.github/workflows', fileName), 'utf8'),
    }))
}

export function linesOfEachJob(workflowText: string): Map<string, string[]> {
  const linesByJobName = new Map<string, string[]>()
  let currentJobLines: string[] | undefined
  let isInJobsSection = false
  for (const line of workflowText.split('\n')) {
    if (/^\s*#/.test(line)) continue
    if (/^jobs:\s*$/.test(line)) {
      isInJobsSection = true
    } else if (/^\S/.test(line)) {
      isInJobsSection = false
      currentJobLines = undefined
    } else if (isInJobsSection) {
      if (/^ {2}\S/.test(line)) {
        const jobName = line.match(/^ {2}(["']?)([\w-]+)\1:\s*(#.*)?$/)?.[2] ?? line.trim()
        currentJobLines = []
        linesByJobName.set(jobName, currentJobLines)
      } else {
        currentJobLines?.push(line)
      }
    }
  }
  return linesByJobName
}
