import { assertApiResponseFields, type ApiCostLine } from '../../../lib/api'
import { createCostLine, type CostLine } from '../../../lib/costLine'

export function toCostLine(apiCostLine: ApiCostLine, path: string, prefix = ''): CostLine {
  assertApiResponseFields(
    apiCostLine,
    path,
    { kind: 'string', slug: 'string', name: 'string', quantity: 'number' },
    prefix,
  )
  return createCostLine(apiCostLine.kind, apiCostLine.slug, apiCostLine.name, apiCostLine.quantity)
}
