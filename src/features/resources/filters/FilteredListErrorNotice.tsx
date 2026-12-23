import type { ReactNode } from 'react'
import { useQueries, type UseQueryOptions } from '@tanstack/react-query'
import { filterOptionLabel, type FilterValue } from './filterModel'
import { resolvedFilterDefinition, type DeclaredFilter } from './filterOptionSources'
import { rejectedSavedValue, valuesWithoutRejectedValue } from './rejectedSavedValues'
import { RejectedSavedValueNotice } from './RejectedSavedValueNotice'

interface FilteredListErrorNoticeProps<Values extends { [Key in keyof Values]: FilterValue }> {
  error: unknown
  declarations: readonly DeclaredFilter<Values>[]
  values: Values
  onChange: (values: Values) => void
  children: ReactNode
}

export function FilteredListErrorNotice<Values extends { [Key in keyof Values]: FilterValue }>({
  error,
  declarations,
  values,
  onChange,
  children,
}: FilteredListErrorNoticeProps<Values>): ReactNode {
  const rejected = rejectedSavedValue(error, declarations, values)
  const queries: UseQueryOptions[] =
    rejected && 'optionSource' in rejected.declaration
      ? [{ ...rejected.declaration.optionSource.queryOptions(''), enabled: false }]
      : []
  const [vocabulary] = useQueries({ queries })
  if (!rejected) return children
  const definition = resolvedFilterDefinition(rejected.declaration, {
    shown: vocabulary?.data,
    unsearched: vocabulary?.data,
    values,
  })
  return (
    <RejectedSavedValueNotice
      label={rejected.declaration.label}
      valueLabel={filterOptionLabel(definition, rejected.savedValues[0])}
      onRemove={() => onChange(valuesWithoutRejectedValue(values, rejected))}
    />
  )
}
