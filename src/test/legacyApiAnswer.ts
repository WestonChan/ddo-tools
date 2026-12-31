import { isRecord } from '../lib/isRecord'

type Row = Record<string, unknown>

function legacyFieldPath(path: string): string {
  return path
    .replace(/^\/(quests\/\d+\/pack|packs\/\d+|sources\/\d+\/recipes\/\d+\/system)\/name$/, '/$1')
    .replace(
      /^\/(augment_sockets|crafting_slots|random_effects)\/(\d+)\/slot_type\/name$/,
      '/$1/$2/label',
    )
}

function splitReference(row: Row, field: string): void {
  const reference = row[field]
  if (reference !== null && !isRecord(reference)) return
  row[field + '_id'] = reference?.id ?? null
  row[field + '_slug'] = reference?.slug ?? null
  row[field] = reference?.name ?? null
}

function restoreLegacyNames(row: Row, collection: string): void {
  if (collection === 'search' && Array.isArray(row.fields))
    row.fields = row.fields.map(legacyFieldPath)
  if (collection === 'source' && row.kind === 'field' && typeof row.path === 'string')
    row.path = legacyFieldPath(row.path)

  if ('verbose_name' in row || 'line' in row) {
    splitReference(row, 'effect')
    if ('verbose_name' in row) delete row.effect
    if ('set' in row) {
      splitReference(row, 'set')
      row.set_name = row.set
      delete row.set
    }
  }
  if (Array.isArray(row.packs) && Array.isArray(row.sets)) {
    const mainSet = row.sets[0] ?? null
    if ('adventure_packs' in row) {
      row.set = mainSet
      row.set_name = mainSet?.name ?? null
    } else {
      row.pack = row.packs[0]?.name ?? null
      row.set = mainSet?.name ?? null
      row.sets = row.sets.map(({ name }) => name)
    }
    delete row.packs
  }
  if (collection === 'clickies') {
    for (const kind of ['clickie', 'spell']) {
      row[kind + '_id'] = row.kind === kind ? row.id : null
      row[kind + '_slug'] = row.kind === kind ? row.slug : null
    }
    delete row.id
    delete row.slug
    delete row.kind
  }

  if (collection === 'unlocks')
    for (const field of ['quest', 'patron', 'pack', 'item', 'crafting_ingredient', 'feat'])
      splitReference(row, field)
  if (collection === 'stations') splitReference(row, 'quest')
  if ('yields_ingredient' in row) splitReference(row, 'yields_ingredient')
  for (const field of ['pack', 'patron', 'system', 'stat', 'target', 'slot', 'grants_slot']) {
    const reference = row[field]
    if (isRecord(reference)) row[field] = reference.name
  }

  if (isRecord(row.slot_type)) {
    row.label = row.slot_type.name
    row.slot_type_slug = row.slot_type.slug
    delete row.slot_type
    if ('option_set' in row) {
      row.option_set_slug = isRecord(row.option_set) ? row.option_set.slug : null
      delete row.option_set
    }
  }
  if (isRecord(row.option_set) && 'position' in row) delete row.option_set.id
  if (collection === 'grants_sockets' || collection === 'socket') {
    row.slot_type_id = row.id
    row.slot_type_slug = row.slug
    delete row.id
    delete row.slug
    row.label = row.name
    delete row.name
  }
  if (collection === 'augment_slot_types') {
    row.label = row.name
    delete row.name
  }
  if (Array.isArray(row.slots)) row.slots = row.slots.map(({ name }) => name)
}

export function legacyApiAnswer(answer: unknown, collection = ''): unknown {
  if (Array.isArray(answer)) return answer.map((entry) => legacyApiAnswer(entry, collection))
  if (!isRecord(answer)) return answer
  const row = Object.fromEntries(
    Object.entries(answer).map(([key, child]) => [key, legacyApiAnswer(child, key)]),
  )
  restoreLegacyNames(row, collection)
  return row
}
