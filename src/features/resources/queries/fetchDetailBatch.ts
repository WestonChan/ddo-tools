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
  isValidRow: (row: unknown) => row is Row
  toDetail: (row: Row) => Detail
}): (slugs: readonly Slug[]) => Promise<Detail[]> {
  return async (slugs) => {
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
        isValidPage: (page) => page.rows.every(declaration.isValidRow),
        responseErrorMessage: `Invalid detail rows for ${declaration.path}`,
      },
    )
    return page.rows.map((row) => declaration.toDetail(row))
  }
}
