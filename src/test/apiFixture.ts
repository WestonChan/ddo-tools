import {
  isApiEffectDetail,
  toApiEffectDetail,
  slugFromPathSegment,
  type ApiEffectDetail,
  type Slug,
} from '../lib/api'

type ApiFixture<Response> = Response extends readonly unknown[]
  ? { [Index in keyof Response]: ApiFixture<Response[Index]> }
  : Response extends object
    ? {
        [Field in keyof Response]: Field extends 'slug' | `${string}_slug`
          ? Response[Field] extends string
            ? Slug
            : Response[Field]
          : ApiFixture<Response[Field]>
      }
    : Response

export function apiFixture<Response>(response: Response): ApiFixture<Response> {
  if (Array.isArray(response)) response.forEach(apiFixture)
  else if (response !== null && typeof response === 'object') {
    const positions = new Set<number>()
    for (const [collection, slots] of Object.entries(response)) {
      if (
        !['augment_sockets', 'crafting_slots', 'random_effects'].includes(collection) ||
        !Array.isArray(slots)
      )
        continue
      for (const slot of slots) {
        if (slot === null || typeof slot !== 'object' || typeof slot.sort_order !== 'number')
          continue
        if (positions.has(slot.sort_order))
          throw new Error(`Repeated item slot position: ${slot.sort_order}`)
        positions.add(slot.sort_order)
      }
    }
    for (const [key, value] of Object.entries(response)) {
      if ((key === 'slug' || key.endsWith('_slug')) && value !== null) {
        if (typeof value !== 'string' || slugFromPathSegment(value) === null)
          throw new Error(`Invalid captured slug: ${key}`)
      } else apiFixture(value)
    }
  }
  return response as ApiFixture<Response>
}

export function effectDetailFixture(response: unknown): ApiEffectDetail {
  if (!isApiEffectDetail(response)) throw new Error('Invalid captured effect detail')
  return toApiEffectDetail(response, '/v1/effects')
}
