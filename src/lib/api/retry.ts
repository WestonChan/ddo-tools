import { CopyError } from '../browserCopy/copyProblems'
import { API_RESPONSE_ERROR, isApiError } from './client'

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return (
    !(error instanceof CopyError) &&
    failureCount < 2 &&
    !(isApiError(error) && error.kind === API_RESPONSE_ERROR)
  )
}
