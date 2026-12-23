import { isApiError } from './client'

export function responseErrorMessage(readResponse: () => unknown): string | null {
  try {
    readResponse()
    return null
  } catch (error) {
    if (isApiError(error)) return error.message
    throw error
  }
}
