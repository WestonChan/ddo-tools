import { isRecord } from '../isRecord'
import { ApiError, API_RESPONSE_ERROR } from './client'
import { slugFromPathSegment } from './entityPaths'
import type { ApiEntityReference, ApiName, Slug } from './types'

function invalidField(path: string, field: string): never {
  throw new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for ${path}: ${field}`)
}

function nameField(value: unknown, path: string, field: string): string {
  return typeof value === 'string' ? value : invalidField(path, field)
}

export function apiReferenceName(value: unknown, path: string, field: string): string {
  if (!isRecord(value)) invalidField(path, field)
  return nameField(value.name, path, field + '.name')
}

export function apiName(value: unknown, path: string, field: string): string {
  return typeof value === 'string' ? value : apiReferenceName(value, path, field)
}

export function nullableApiName(value: ApiName | null, path: string, field: string): string | null {
  return value === null ? null : apiName(value, path, field)
}

export function apiSlug(value: unknown, path: string, field: string): Slug {
  const slug = typeof value === 'string' ? slugFromPathSegment(value) : null
  return slug ?? invalidField(path, field)
}

export function apiReferenceSlug(value: unknown, path: string, field: string): Slug {
  if (!isRecord(value)) invalidField(path, field)
  return apiSlug(value.slug, path, field + '.slug')
}

export function apiReference(value: unknown, path: string, prefix: string): ApiEntityReference {
  if (!isRecord(value)) invalidField(path, prefix)
  return {
    slug: apiSlug(value.slug, path, prefix + 'slug'),
    name: nameField(value.name, path, prefix + 'name'),
  }
}
