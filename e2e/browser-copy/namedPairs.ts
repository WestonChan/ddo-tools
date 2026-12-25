import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { listedItem } from '../itemFixtures'
import { standInPair, type StandInAnswer, type StandInPair } from '../standInPair'

export function answersNaming(itemName: string): StandInAnswer[] {
  const item = { ...capturedArmor, name: itemName }
  const found = (path: string, body: object): StandInAnswer => ({
    path,
    status: 200,
    location: null,
    body: JSON.stringify(body),
  })
  return [
    found('/v1/items?q=nothing', { total: 0, limit: 200, offset: 0, items: [] }),
    found('/v1/items?view=full', { total: 1, limit: 50, offset: 0, items: [item] }),
    found('/v1/items', { total: 1, limit: 200, offset: 0, items: [listedItem(item)] }),
    found(`/v1/items/${item.slug}`, item),
  ]
}

export function pairNaming(
  itemName: string,
  changes: { apiCommit?: string; apiModule?: string; answerShapes?: string } = {},
): StandInPair {
  return standInPair({ apiCommit: itemName, answers: answersNaming(itemName), ...changes })
}
