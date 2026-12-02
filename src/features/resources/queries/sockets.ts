import { assertApiResponseFields, type ApiSocket, type Slug } from '../../../lib/api'

export interface Socket {
  slotTypeSlug: Slug
  label: string
  family: string
  qualifier: string | null
}

export const SOCKET_RESPONSE_FIELDS = {
  slot_type_slug: 'string',
  label: 'string',
  family: 'string',
  qualifier: 'nullable-string',
} as const

export const SOCKET_UNSHOWN_KEYS = ['slot_type_id', 'variant'] as const

export function toSocket(response: ApiSocket, path: string, prefix: string): Socket {
  assertApiResponseFields(response, path, SOCKET_RESPONSE_FIELDS, prefix)
  return {
    slotTypeSlug: response.slot_type_slug,
    label: response.label,
    family: response.family,
    qualifier: response.qualifier,
  }
}
