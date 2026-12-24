import type { FilterOption } from '../../../components'

export interface NumericRange {
  min: string
  max: string
}

export type FilterValue = string | string[] | NumericRange | boolean

type MatchKeyOf<Values> = {
  [Key in keyof Values & string]: Values[Key] extends 'any' | 'all'
    ? 'any' | 'all' extends Values[Key]
      ? Key
      : never
    : never
}[keyof Values & string]

export interface RangeDefinition {
  minLabel: string
  maxLabel: string
  minimum: number
  maximum: number
  minPlaceholder: string
  maxPlaceholder: string
  hint: string
}

interface FilterDefinitionBase<Key extends string> {
  key: Key
  label: string
  shortLabel?: string
  accessibleName?: string
  appliedGroupLabel?: string
  group?: string
  formatValue?: (value: FilterValue) => string
  selectedOptionLabels?: ReadonlyMap<string, string>
}

export type AnyFilterDefinition =
  | (FilterDefinitionBase<string> & {
      kind: 'single' | 'multi'
      options?: FilterOption[]
      searchPlaceholder?: string
      isServerSearched?: boolean
      shouldPreserveOptionOrder?: boolean
      optionCount?: number
      hoverKind?: string
      matchKey?: string
    })
  | (FilterDefinitionBase<string> & { kind: 'range'; range: RangeDefinition })
  | (FilterDefinitionBase<string> & { kind: 'toggle' })

export type FilterDefinition<Values extends { [Key in keyof Values]: FilterValue }> = {
  [Key in keyof Values & string]: Values[Key] extends NumericRange
    ? FilterDefinitionBase<Key> & { kind: 'range'; range: RangeDefinition }
    : Values[Key] extends string[]
      ? FilterDefinitionBase<Key> & {
          kind: 'multi'
          matchKey?: MatchKeyOf<Values>
          options?: FilterOption[]
          searchPlaceholder?: string
          isServerSearched?: boolean
          shouldPreserveOptionOrder?: boolean
          optionCount?: number
          hoverKind?: string
        }
      : Values[Key] extends boolean
        ? FilterDefinitionBase<Key> & { kind: 'toggle' }
        : Values[Key] extends string
          ? FilterDefinitionBase<Key> & {
              kind: 'single'
              options?: FilterOption[]
              searchPlaceholder?: string
              isServerSearched?: boolean
              shouldPreserveOptionOrder?: boolean
              optionCount?: number
              hoverKind?: string
            }
          : never
}[keyof Values & string]

export interface AppliedFilterValue {
  key: string
  groupFacts: string[]
  value: string | boolean | null
  text: string
}

function isNumericRange(value: FilterValue | undefined): value is NumericRange {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function filterOptionLabel(definition: AnyFilterDefinition, value: string): string {
  const options = 'options' in definition ? definition.options : undefined
  return (
    options
      ?.flatMap((option) => [option, ...(option.children ?? [])])
      .find((option) => option.value === value)?.label ??
    definition.selectedOptionLabels?.get(value) ??
    value
  )
}

export function appliedFilterValues<Values extends { [Key in keyof Values]: FilterValue }>(
  definitions: readonly FilterDefinition<Values>[],
  values: Values,
): AppliedFilterValue[] {
  return definitions.flatMap<AppliedFilterValue>((definition) => {
    const selectedValue = values[definition.key]
    const matchKey =
      definition.kind === 'multi' && Array.isArray(selectedValue) && selectedValue.length > 1
        ? definition.matchKey
        : undefined
    const groupFacts =
      definition.appliedGroupLabel === undefined && matchKey
        ? [definition.label, String(values[matchKey])]
        : [definition.appliedGroupLabel ?? definition.shortLabel ?? definition.label]
    if (definition.kind === 'range') {
      if (!isNumericRange(selectedValue) || !isFilterSet(definition, selectedValue)) return []
      return [
        {
          key: definition.key,
          groupFacts,
          value: null,
          text: filterChipText(definition, selectedValue),
        },
      ]
    }
    if (definition.kind === 'multi') {
      if (!Array.isArray(selectedValue)) return []
      return selectedValue.map((selected) => ({
        key: definition.key,
        groupFacts,
        value: selected,
        text: filterOptionLabel(definition, selected),
      }))
    }
    if (typeof selectedValue !== 'string' && typeof selectedValue !== 'boolean') return []
    if (!selectedValue) return []
    return [
      {
        key: definition.key,
        groupFacts,
        value: selectedValue,
        text:
          definition.kind === 'toggle'
            ? definition.label
            : filterOptionLabel(definition, String(selectedValue)),
      },
    ]
  })
}

export function clearedFilterValues<Values extends { [Key in keyof Values]: FilterValue }>(
  values: Values,
  definition: FilterDefinition<Values>,
  value: string | boolean | null,
): Values {
  const selectedValue = values[definition.key]
  if (definition.kind === 'range') return clearedFilterChipValues(values, definition)
  if (definition.kind === 'multi') {
    return {
      ...values,
      [definition.key]: Array.isArray(selectedValue)
        ? selectedValue.filter((selected) => selected !== value)
        : [],
    }
  }
  return { ...values, [definition.key]: definition.kind === 'toggle' ? false : '' }
}

export function clearedFilterChipValues<Values extends { [Key in keyof Values]: FilterValue }>(
  values: Values,
  definition: FilterDefinition<Values>,
): Values {
  const emptyValue =
    definition.kind === 'range'
      ? { min: '', max: '' }
      : definition.kind === 'multi'
        ? []
        : definition.kind === 'toggle'
          ? false
          : ''
  return { ...values, [definition.key]: emptyValue }
}

export function commitNumericRange(
  min: string,
  max: string,
  minimum: number,
  maximum: number,
): NumericRange {
  function normalizedBound(text: string): string {
    if (text.trim() === '') return ''
    const parsed = Number(text)
    return Number.isFinite(parsed)
      ? String(Math.max(minimum, Math.min(maximum, Math.round(parsed))))
      : ''
  }
  const normalizedMin = normalizedBound(min)
  const normalizedMax = normalizedBound(max)
  if (normalizedMin && normalizedMax && Number(normalizedMin) > Number(normalizedMax)) {
    return { min: normalizedMax, max: normalizedMin }
  }
  return { min: normalizedMin, max: normalizedMax }
}

export function isFilterSet(
  definition: AnyFilterDefinition,
  value: FilterValue | undefined,
): boolean {
  if (definition.kind === 'range') return isNumericRange(value) && !!(value.min || value.max)
  if (definition.kind === 'multi') return Array.isArray(value) && value.length > 0
  return !!value
}

export function hasAppliedFilters<Values extends { [Key in keyof Values]: FilterValue }>(
  declarations: readonly (AnyFilterDefinition & { key: keyof Values & string })[],
  values: Values,
): boolean {
  return declarations.some((declaration) => isFilterSet(declaration, values[declaration.key]))
}

export function filterChipText(
  definition: AnyFilterDefinition,
  value: FilterValue | undefined,
): string {
  if (!isFilterSet(definition, value)) return definition.shortLabel ?? definition.label
  if (definition.kind === 'range' && isNumericRange(value)) {
    if (definition.formatValue) return definition.formatValue(value)
    return value.min && value.max
      ? `${value.min}–${value.max}`
      : value.min
        ? `≥ ${value.min}`
        : `≤ ${value.max}`
  }
  return definition.label
}

export function filterChipHint(
  definition: AnyFilterDefinition,
  value: FilterValue | undefined,
): string {
  if (!isFilterSet(definition, value)) return definition.label
  if (definition.kind === 'range') {
    return `${definition.shortLabel ?? definition.label} ${filterChipText(definition, value)}`
  }
  if (definition.kind === 'multi' && Array.isArray(value)) {
    return `${definition.label}: ${value.map((selected) => filterOptionLabel(definition, selected)).join(', ')}`
  }
  if (definition.kind === 'single')
    return `${definition.label}: ${filterOptionLabel(definition, String(value))}`
  if (definition.kind === 'toggle') return `${definition.label}: on`
  return definition.label
}
