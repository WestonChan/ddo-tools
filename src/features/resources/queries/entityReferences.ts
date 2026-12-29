import { apiReference, type ApiEntityReference, type Slug } from '../../../lib/api'

export interface EntityReference {
  slug: Slug
  name: string
}

export function toEntityReference(
  response: ApiEntityReference,
  path: string,
  prefix: string,
): EntityReference {
  return apiReference(response, path, prefix)
}
