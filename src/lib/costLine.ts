import type { ApiCostLineKind, Slug } from './api'

export interface CostLine {
  readonly kind: ApiCostLineKind
  readonly slug: Slug
  readonly name: string
  readonly quantity: number
  readonly __costLine: unique symbol
}

export function createCostLine(
  kind: ApiCostLineKind,
  slug: Slug,
  name: string,
  quantity: number,
): CostLine {
  return { kind, slug, name, quantity } as CostLine
}

export function costLineKey({ kind, slug }: CostLine): string {
  return JSON.stringify([kind, slug])
}

export function costLineLabel(cost: CostLine): string {
  return `${cost.quantity} × ${cost.name}`
}
