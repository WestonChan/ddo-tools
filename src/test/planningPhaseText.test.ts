import { globSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'

function phaseReferencesIn(path: string, sourceText: string): string[] {
  const sourceFile = ts.createSourceFile(path, sourceText, ts.ScriptTarget.Latest)
  const references: string[] = []

  function collectPhaseReferences(node: ts.Node): void {
    if (
      (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) &&
      /\bphases?\s*(?:[-#]\s*)?\d/i.test(node.text)
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
      references.push(`${path}:${line + 1}: ${node.text.trim()}`)
    }
    ts.forEachChild(node, collectPhaseReferences)
  }

  collectPhaseReferences(sourceFile)
  return references
}

it('keeps numbered planning phases out of string literals and JSX text', () => {
  const sourcePaths = globSync('src/**/*.{ts,tsx}', {
    exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/features/resources/dev/**'],
  })
  expect(sourcePaths.length).toBeGreaterThan(0)
  const phaseReferences = sourcePaths.flatMap((path) =>
    phaseReferencesIn(path, readFileSync(path, 'utf8')),
  )
  expect(phaseReferences).toEqual([])
})

it.each([
  'const hint = "Phase 8"',
  'const hint = `Phase 4g`',
  'const hint = `${feature} arrives in Phase 12`',
  '<button title="Phase 8" />',
  '<p>Phase 8</p>',
  '"Phases 8 and 9"',
  '"Phase-8"',
  '"Phase #8"',
])('detects a planning phase in %s', (sourceText) => {
  expect(phaseReferencesIn('hint.tsx', sourceText)).toHaveLength(1)
})

it('allows a phase without a number', () => {
  expect(phaseReferencesIn('hint.tsx', '<p>a later phase of the fight</p>')).toEqual([])
})
