import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('keeps the live API address out of every tracked file', () => {
  const host = 'ddo-data.fly' + '.dev'
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
  const mentions: string[] = []
  for (const file of files) {
    const contents = readFileSync(file, 'utf8').toLowerCase()
    if (!contents.includes(host)) continue
    contents.split('\n').forEach((line, index) => {
      if (line.includes(host)) mentions.push(`${file}:${index + 1}`)
    })
  }
  expect(mentions).toEqual([])
})
