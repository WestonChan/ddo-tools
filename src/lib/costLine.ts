export interface CostLine {
  readonly name: string
  readonly quantity: number
  readonly __costLine: unique symbol
}

export function createCostLine(name: string, quantity: number): CostLine {
  return { name, quantity } as CostLine
}

export function costLineLabel(cost: CostLine): string {
  return `${cost.quantity} × ${cost.name}`
}
