import type { ApiIngredientCost } from '../../../lib/api'
import { createCostLine, type CostLine } from '../../../lib/costLine'

export function toCostLine(cost: ApiIngredientCost): CostLine {
  return createCostLine(cost.ingredient, cost.quantity)
}
