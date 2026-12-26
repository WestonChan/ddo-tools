import { globSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'

function phaseReferencesIn(path: string): string[] {
  const sourceFile = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest)
  const references: string[] = []

  function collectPhaseReferences(node: ts.Node): void {
    if (
      (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) &&
      /\bphase\s*\d/i.test(node.text)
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
    exclude: [
      'src/test/**',
      'src/**/*.test.{ts,tsx}',
      'src/features/resources/dev/**',
      'src/features/landing/data/sitePatchNotes.ts',
    ],
  })
  expect(sourcePaths.length).toBeGreaterThan(0)
  expect(sourcePaths.flatMap(phaseReferencesIn)).toEqual([])
})
