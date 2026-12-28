import type { UseQueryOptions } from '@tanstack/react-query'
import type { FilterOption } from '../../../components'
import type { ApiQueryParameters } from '../../../lib/api'
import type { FilterDefinition, FilterValue, FilterValueLabel } from './filterModel'

export interface FilterOptionSet {
  options: FilterOption[]
  optionCount?: number
  selectedOptionLabels?: ReadonlyMap<string, FilterValueLabel>
}

export interface FilterOptionRequest {
  readonly path: string
  readonly parameters: Readonly<ApiQueryParameters>
}

export interface FilterOptionSource<Values, Vocabulary = unknown> {
  readonly request: FilterOptionRequest
  restoredLabelSource: 'value' | 'vocabulary'
  isVocabularyNeededToLabel?: (value: string) => boolean
  queryOptions: (searchQuery: string) => UseQueryOptions<Vocabulary>
  isServerSearched?: boolean
  toOptionSet: (input: {
    shown: Vocabulary | undefined
    unsearched: Vocabulary | undefined
    values: Values
  }) => FilterOptionSet
}

export function filterOptionSource<Values, Vocabulary>(
  source: FilterOptionSource<Values, Vocabulary>,
): FilterOptionSource<Values> {
  return source as unknown as FilterOptionSource<Values>
}

export type DeclaredFilter<
  Values extends { [Key in keyof Values]: FilterValue },
  CardKind extends string = string,
> =
  | Exclude<FilterDefinition<Values, CardKind>, { kind: 'multi' }>
  | (Omit<
      Extract<FilterDefinition<Values, CardKind>, { kind: 'multi' }>,
      'options' | 'optionCount' | 'selectedOptionLabels' | 'isServerSearched'
    > & {
      parameter: string
      optionSource: FilterOptionSource<Values>
      options?: never
      optionCount?: never
      selectedOptionLabels?: never
      isServerSearched?: never
    })

export function resolvedFilterDefinition<
  Values extends { [Key in keyof Values]: FilterValue },
  CardKind extends string = string,
>(
  declaration: DeclaredFilter<Values, CardKind>,
  input: Parameters<FilterOptionSource<Values>['toOptionSet']>[0],
): FilterDefinition<Values, CardKind> {
  if (!('optionSource' in declaration)) return declaration
  const { optionSource, ...definition } = declaration
  return {
    ...definition,
    ...optionSource.toOptionSet(input),
    isServerSearched: optionSource.isServerSearched,
  } as unknown as FilterDefinition<Values, CardKind>
}

export function locallySearched<
  Values extends { [Key in keyof Values]: FilterValue },
  CardKind extends string = string,
>(declarations: readonly DeclaredFilter<Values, CardKind>[]): DeclaredFilter<Values, CardKind>[] {
  return declarations.map((declaration) =>
    'optionSource' in declaration
      ? { ...declaration, optionSource: { ...declaration.optionSource, isServerSearched: false } }
      : declaration,
  )
}
