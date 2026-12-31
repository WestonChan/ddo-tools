import {
  apiSlug,
  apiReferenceSlug,
  type ApiItemAugmentSocket,
  type ApiItemRandomEffect,
  assertApiResponseFields,
  type ApiSocket,
  type Slug,
} from '../../../lib/api'
import { toEntityReference, type EntityReference } from './entityReferences'

export interface Socket {
  slotTypeSlug: string
  label: string
  kind: ApiSocket['kind']
  craftingSystem: EntityReference | null
}

const socketReferenceFields = { slug: 'string', name: 'string' } as const
const slotLabelFields = { slot_type_slug: 'string', label: 'string' } as const
const socketFacts = {
  kind: 'string',
  crafting_system: 'nullable-object',
} as const

export const SOCKET_RESPONSE_FIELDS = { ...socketReferenceFields, ...socketFacts }

export const SOCKET_UNSHOWN_KEYS = ['id', 'variant', 'family', 'qualifier'] as const

export function socketType(
  response: ApiSocket | ApiItemAugmentSocket,
  path: string,
  prefix: string,
): Pick<Socket, 'slotTypeSlug' | 'label'> {
  if (
    'slot_type' in response ||
    'slug' in response ||
    (!('label' in response) && !('slot_type_slug' in response))
  ) {
    const reference = 'slot_type' in response ? response.slot_type : response
    assertApiResponseFields(
      reference,
      path,
      socketReferenceFields,
      'slot_type' in response ? prefix + 'slot_type.' : prefix,
    )
    return { slotTypeSlug: reference.slug, label: reference.name }
  }
  assertApiResponseFields(response, path, slotLabelFields, prefix)
  return {
    slotTypeSlug: response.slot_type_slug,
    label: response.label,
  }
}

export function optionSetSlug(
  slot: ApiItemRandomEffect,
  path: string,
  prefix: string,
): Slug | null {
  if ('option_set' in slot)
    return slot.option_set === null
      ? null
      : apiReferenceSlug(slot.option_set, path, prefix + 'option_set')
  return slot.option_set_slug === null
    ? null
    : apiSlug(slot.option_set_slug, path, prefix + 'option_set_slug')
}

export function toSocket(response: ApiSocket, path: string, prefix: string): Socket {
  assertApiResponseFields(response, path, socketFacts, prefix)
  return {
    ...socketType(response, path, prefix),
    kind: response.kind,
    craftingSystem:
      response.crafting_system === null
        ? null
        : toEntityReference(response.crafting_system, path, `${prefix}crafting_system.`),
  }
}
