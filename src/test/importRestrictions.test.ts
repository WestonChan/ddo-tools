import { ESLint, Linter } from 'eslint'
import { expect, it } from 'vitest'

const eslint = new ESLint()
const wildcards = [
  "export * from '../../../../components'",
  "import * as cards from '../../../../components'",
]
const control = [
  "import {useHoverCardControl} from '../HoverCard'",
  "import {useHoverCardControl} from '../../../../components'",
  ...wildcards,
]
const chip = "import {FilterChipRow} from '../filters/FilterChipRow'"
const app = "import {App} from '../../app/App'"
const feature = "import {item} from '../../features/gear/gear'"
const direct = "import {item} from '../../gear/gear'"
const deep = "import {item} from '../features/resources/components/ItemPicker'"
const constructorImports = [
  "import {createHoverCard} from '../../../../components'",
  "import {createHoverCard as another} from '../../../../components/index.ts'",
  "import {createHoverCard} from '../../../../components/HoverCard'",
  "import {createHoverCard} from '../../../../components/HoverCard/HoverCard.tsx'",
  "export {createHoverCard} from '../../../../components'",
  ...wildcards,
]
const shared = [app, feature, deep, chip]
const featureBase = [app, feature, direct, chip]
const featureImports = [...featureBase, ...control]
const filters = [app, feature, direct, ...control]
const cases: [string, string[]][] = [
  ['scripts/verify.mjs', control],
  ['src/router.tsx', [feature, deep, chip, ...control]],
  ['src/app/AppLayout.tsx', [feature, deep, chip, ...control]],
  ['src/app/AppLayout.test.tsx', control],
  ['src/hooks/useDebouncedValue.ts', [...shared, ...control]],
  ['src/components/index.ts', shared],
  ['src/components/Combobox.tsx', shared],
  ['src/components/HoverCard/HoverCard.tsx', shared],
  ['src/features/build/components/HotbarSlot.tsx', [...featureImports, deep]],
  ['src/features/resources/components/ItemPicker.tsx', [...featureImports, ...constructorImports]],
  [
    'src/features/resources/components/detail/SocketPicker.tsx',
    [...featureBase, ...constructorImports],
  ],
  ['src/features/resources/components/detail/referenceCards.tsx', featureImports],
  ['src/features/resources/components/detail/BonusDetailCard.test.tsx', featureImports],
  ['src/features/resources/queries/itemList.test.ts', [...featureImports, ...constructorImports]],
  ['src/features/resources/filters/FilterChipRow.tsx', [...filters, ...constructorImports]],
  ['src/features/resources/filters/FilterChipRow.test.tsx', filters],
]
it.each(cases)('keeps the complete import restrictions for %s', async (path, expected) => {
  const { rules } = await eslint.calculateConfigForFile(path)
  const rule = rules['no-restricted-imports']
  expect(rule[0]).toBe(2)
  const linter = new Linter()
  const imports = [app, feature, direct, deep, chip, ...control, ...constructorImports]
  const rejected = imports.filter((statement) => {
    const diagnostics = linter.verify(statement, { rules: { 'no-restricted-imports': rule } })
    return diagnostics.some((message) => message.ruleId === 'no-restricted-imports')
  })
  expect(new Set(rejected)).toEqual(new Set(expected))
})
