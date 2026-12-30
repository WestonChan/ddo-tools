import {
  SLUG_ADDRESS_PARAMETER,
  fetchApiPage,
  type ApiQueryParameters,
  type Slug,
} from '../../../lib/api'

export const DETAIL_BATCH_LIMIT = 50

export function detailBatchFetcher<Row, Detail>(declaration: {
  path: string
  rowsKey: string
  parameters?: ApiQueryParameters
  rowError: (row: unknown, path: string, prefix: string) => string | null
  toDetail: (row: Row, path: string, prefix: string) => Detail
}): (slugs: readonly Slug[]) => Promise<Detail[]> {
  const prefix = (index: number): string => `${declaration.rowsKey}[${index}].`
  return async (slugs) => {
    let error: string | null = null
    const page = await fetchApiPage<Row, string>(
      declaration.path,
      declaration.rowsKey,
      {
        ...declaration.parameters,
        [SLUG_ADDRESS_PARAMETER]: slugs,
        view: 'full',
        limit: DETAIL_BATCH_LIMIT,
      },
      {
        isValidPage: (page) =>
          page.rows.every((row, index) => {
            error = declaration.rowError(row, declaration.path, prefix(index))
            return error === null
          }),
        get responseErrorMessage() {
          return error ?? `Invalid detail rows for ${declaration.path}`
        },
      },
    )
    return page.rows.map((row, index) => declaration.toDetail(row, declaration.path, prefix(index)))
  }
}
