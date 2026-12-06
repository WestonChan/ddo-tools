import { assertApiResponseFields, type ApiSocket, type Slug } from '../../../lib/api'
import { toEntityReference, type EntityReference } from './entityReferences'

export interface Socket {
  slotTypeSlug: Slug
  label: string
  kind: ApiSocket['kind']
  craftingSystem: EntityReference | null
}

export const SOCKET_RESPONSE_FIELDS = {
  slot_type_slug: 'string',
  label: 'string',
  kind: 'string',
  crafting_system: 'nullable-object',
} as const

export const SOCKET_UNSHOWN_KEYS = ['slot_type_id', 'variant', 'family', 'qualifier'] as const

export function toSocket(response: ApiSocket, path: string, prefix: string): Socket {
  assertApiResponseFields(response, path, SOCKET_RESPONSE_FIELDS, prefix)
  return {
    slotTypeSlug: response.slot_type_slug,
    label: response.label,
    kind: response.kind,
    craftingSystem:
      response.crafting_system === null
        ? null
        : toEntityReference(response.crafting_system, path, `${prefix}crafting_system.`),
  }
}
