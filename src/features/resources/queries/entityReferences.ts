import { assertApiResponseFields, type ApiEntityReference, type Slug } from '../../../lib/api'

export interface EntityReference {
  slug: Slug
  name: string
}

export function toEntityReference(
  response: ApiEntityReference,
  path: string,
  prefix: string,
): EntityReference {
  assertApiResponseFields(response, path, { slug: 'string', name: 'string' }, prefix)
  return { slug: response.slug, name: response.name }
}
