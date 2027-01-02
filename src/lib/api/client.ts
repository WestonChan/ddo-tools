import { CopyError } from '../browserCopy/copyProblems'
import { currentAnswerRequest, SERVER_TIMEOUT_MS } from './answerSource'
import type { ApiPage, ApiQueryParameters } from './types'

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_URL || window.location.origin
).replace(/\/$/, '')

const HTTP_ERROR_BODY_MAX_LENGTH = 300
export const WHOLE_LIST_PAGE_LIMIT = 10_000

export const API_HTTP_ERROR = 'api-http' as const
export const API_NETWORK_ERROR = 'api-network' as const
export const API_TIMEOUT_ERROR = 'api-timeout' as const
export const API_RESPONSE_ERROR = 'api-response' as const

export type ApiErrorKind =
  | typeof API_HTTP_ERROR
  | typeof API_NETWORK_ERROR
  | typeof API_TIMEOUT_ERROR
  | typeof API_RESPONSE_ERROR

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly httpStatus: number
  readonly responseErrorText: string | null
  constructor(
    kind: ApiErrorKind,
    httpStatus: number,
    message: string,
    options?: ErrorOptions & { responseErrorText?: string | null },
  ) {
    super(message, options)
    this.name = 'ApiError'
    this.kind = kind
    this.httpStatus = httpStatus
    this.responseErrorText = options?.responseErrorText ?? null
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

function responseErrorTextFromBody(body: string): string | null {
  try {
    const parsed: unknown = JSON.parse(body)
    return parsed !== null &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof parsed.error === 'string'
      ? parsed.error
      : null
  } catch {
    return null
  }
}

export function apiUrl(path: string, queryParameters?: ApiQueryParameters): string {
  const url = `${API_BASE_URL}${path}`
  if (!queryParameters) return url
  const searchParameters = new URLSearchParams()
  for (const [key, value] of Object.entries(queryParameters)) {
    if (Array.isArray(value)) {
      for (const name of value) if (name) searchParameters.append(key, name)
      continue
    }
    if (value === undefined || value === '' || value === false) continue
    searchParameters.append(key, String(value))
  }
  const queryString = searchParameters.toString()
  return queryString ? `${url}?${queryString}` : url
}

function isTimeout(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  )
}

export async function fetchApiJson<T>(
  path: string,
  queryParameters?: ApiQueryParameters,
  cache?: RequestCache,
): Promise<T> {
  const { send, isCurrent } = currentAnswerRequest()
  const requireCurrentSource = (): void => {
    if (!isCurrent())
      throw new ApiError(API_RESPONSE_ERROR, 0, `The answer source changed while reading ${path}`)
  }
  const url = apiUrl(path, queryParameters)
  try {
    const response = await send(url, {
      headers: { accept: 'application/json' },
      ...(cache ? { cache } : {}),
    })
    if (!response.ok) {
      const errorBodyText = await response.text().catch((error: unknown) => {
        if (isTimeout(error)) throw error
        return ''
      })
      requireCurrentSource()
      const errorBodyCharacters = Array.from(errorBodyText)
      const errorBodyPreview =
        errorBodyCharacters.length > HTTP_ERROR_BODY_MAX_LENGTH
          ? `${errorBodyCharacters.slice(0, HTTP_ERROR_BODY_MAX_LENGTH).join('')}…`
          : errorBodyText
      const statusDescription = [response.status, response.statusText].filter(Boolean).join(' ')
      throw new ApiError(
        API_HTTP_ERROR,
        response.status,
        `${statusDescription} for ${path}${errorBodyPreview ? `: ${errorBodyPreview}` : ''}`,
        { responseErrorText: responseErrorTextFromBody(errorBodyText) },
      )
    }
    let answer: T
    try {
      answer = (await response.json()) as T
    } catch (error) {
      if (isTimeout(error)) throw error
      throw new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for ${path}: body is not JSON`, {
        cause: error,
      })
    }
    requireCurrentSource()
    return answer
  } catch (err) {
    if (err instanceof ApiError || err instanceof CopyError) throw err
    if (isTimeout(err)) {
      throw new ApiError(
        API_TIMEOUT_ERROR,
        0,
        `Request timed out after ${SERVER_TIMEOUT_MS / 1000}s: ${path}`,
      )
    }
    throw new ApiError(API_NETWORK_ERROR, 0, err instanceof Error ? err.message : 'Network error', {
      cause: err,
    })
  }
}

export async function fetchValidatedApiJson<T>(
  path: string,
  queryParameters: ApiQueryParameters | undefined,
  isValidResponse: (response: unknown) => response is T,
  responseErrorMessage: string | ((invalidResponse: unknown) => string),
): Promise<T> {
  const response = await fetchApiJson<unknown>(path, queryParameters)
  if (isValidResponse(response)) return response
  const reloadedResponse = await fetchApiJson<unknown>(path, queryParameters, 'reload')
  if (isValidResponse(reloadedResponse)) return reloadedResponse
  throw new ApiError(
    API_RESPONSE_ERROR,
    0,
    typeof responseErrorMessage === 'function'
      ? responseErrorMessage(reloadedResponse)
      : responseErrorMessage,
  )
}

function invalidPageField(page: unknown, rowsKey: string): string | null {
  if (!page || typeof page !== 'object' || Array.isArray(page)) return 'body'
  const pageFields = page as Record<string, unknown>
  if (!Array.isArray(pageFields[rowsKey])) return rowsKey
  if (!Number.isSafeInteger(pageFields.total) || (pageFields.total as number) < 0) return 'total'
  if (!Number.isSafeInteger(pageFields.limit) || (pageFields.limit as number) < 1) return 'limit'
  if (!Number.isSafeInteger(pageFields.offset) || (pageFields.offset as number) < 0) return 'offset'
  return null
}

function toRowsPage<T, K extends string>(page: ApiPage<T, K>, rowsKey: K): ApiPage<T, 'rows'> {
  return { rows: page[rowsKey], total: page.total, limit: page.limit, offset: page.offset }
}

export async function fetchApiPage<T, K extends string>(
  path: string,
  rowsKey: K,
  queryParameters?: ApiQueryParameters,
  validation?: {
    isValidPage: (page: ApiPage<T, 'rows'>) => boolean
    responseErrorMessage: string
  },
): Promise<ApiPage<T, 'rows'>> {
  const page = await fetchValidatedApiJson<ApiPage<T, K>>(
    path,
    queryParameters,
    (response): response is ApiPage<T, K> =>
      invalidPageField(response, rowsKey) === null &&
      (validation?.isValidPage(toRowsPage(response as ApiPage<T, K>, rowsKey)) ?? true),
    (invalidResponse) => {
      const invalidField = invalidPageField(invalidResponse, rowsKey)
      if (invalidField) {
        return `Invalid list response for ${path} (${rowsKey}): ${invalidField}`
      }
      return validation?.responseErrorMessage ?? `Invalid list response for ${path} (${rowsKey})`
    },
  )
  return toRowsPage(page, rowsKey)
}

export type ApiErrorDescriptionKind =
  'connection' | 'slow' | 'busy' | 'server' | 'not-found' | 'our-bug'

export interface ApiErrorDescription {
  kind: ApiErrorDescriptionKind
  heading: string
  hint: string
  canRetry: boolean
  canReport: boolean
}

const OUR_BUG_DESCRIPTION: ApiErrorDescription = {
  kind: 'our-bug',
  heading: 'Something went wrong on our side.',
  hint: "This isn't something you can fix. Please report it so we can.",
  canRetry: true,
  canReport: true,
}

export function apiErrorDescription(
  error: unknown,
  options: { missingResourceName?: string } = {},
): ApiErrorDescription {
  if (!isApiError(error)) return OUR_BUG_DESCRIPTION
  switch (error.kind) {
    case API_NETWORK_ERROR:
      return {
        kind: 'connection',
        heading: 'Could not reach the game-data service.',
        hint: 'Check your connection, then retry.',
        canRetry: true,
        canReport: false,
      }
    case API_TIMEOUT_ERROR:
      return {
        kind: 'slow',
        heading: 'The game-data service is taking too long.',
        hint: 'It may be waking up. Retry in a moment.',
        canRetry: true,
        canReport: false,
      }
    case API_HTTP_ERROR:
      if (error.httpStatus === 429) {
        return {
          kind: 'busy',
          heading: 'Too many requests.',
          hint: 'Wait a few seconds, then retry.',
          canRetry: true,
          canReport: false,
        }
      }
      if (error.httpStatus >= 500 && error.httpStatus < 600) {
        return {
          kind: 'server',
          heading: 'The game-data service had a problem.',
          hint: 'Retry in a moment. If the problem continues, please report a bug.',
          canRetry: true,
          canReport: true,
        }
      }
      if (error.httpStatus === 404 && options.missingResourceName) {
        return {
          kind: 'not-found',
          heading: `This ${options.missingResourceName} no longer exists.`,
          hint: 'Pick another row from the list.',
          canRetry: false,
          canReport: false,
        }
      }
      return OUR_BUG_DESCRIPTION
    case API_RESPONSE_ERROR:
      return OUR_BUG_DESCRIPTION
  }
}

type ApiResponseFieldType =
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'nullable-string'
  | 'nullable-number'
  | 'nullable-object'

export function assertApiResponseFields(
  response: unknown,
  path: string,
  fields: Record<string, ApiResponseFieldType>,
  fieldPrefix = '',
): void {
  if (response === null || typeof response !== 'object' || Array.isArray(response)) {
    throw new ApiError(
      API_RESPONSE_ERROR,
      0,
      `Invalid response for ${path}: ${fieldPrefix || 'body'}`,
    )
  }
  const responseFields = response as Record<string, unknown>
  for (const [field, expectedType] of Object.entries(fields)) {
    const value = responseFields[field]
    const isValid =
      expectedType === 'array'
        ? Array.isArray(value)
        : expectedType === 'nullable-string'
          ? value === null || typeof value === 'string'
          : expectedType === 'nullable-number'
            ? value === null || typeof value === 'number'
            : expectedType === 'nullable-object'
              ? value === null || (typeof value === 'object' && !Array.isArray(value))
              : typeof value === expectedType
    if (!isValid) {
      throw new ApiError(
        API_RESPONSE_ERROR,
        0,
        `Invalid response for ${path}: ${fieldPrefix}${field}`,
      )
    }
  }
}
