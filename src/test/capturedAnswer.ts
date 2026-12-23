import { readFileSync } from 'node:fs'
import { manifest } from '../../scripts/api-captures.mjs'

interface CapturedAnswer {
  status: number
  contentType: string
  body: string
}

export function capturedRequest(file: string): { path: string; status: number } {
  const capture = (manifest as Record<string, string | { path: string; status: number }>)[file]
  if (!capture) throw new Error(`Unknown API capture: ${file}`)
  return typeof capture === 'string' ? { path: capture, status: 200 } : capture
}

export function capturedAnswer(file: string): CapturedAnswer {
  return {
    status: capturedRequest(file).status,
    contentType: 'application/json',
    body: readFileSync(file, 'utf8'),
  }
}

export function capturedRejection(file: string): Response {
  const { status, contentType, body } = capturedAnswer(file)
  if (status < 400) throw new Error(`${file} is not a rejection: it was captured with ${status}`)
  return new Response(body, { status, headers: { 'content-type': contentType } })
}

export function capturedParameter(file: string, parameter: string): string {
  const { path } = capturedRequest(file)
  const captured = new URL(path, 'https://captured-api.invalid').searchParams.get(parameter)
  if (captured === null) throw new Error(`${path} has no ${parameter} parameter`)
  return captured
}
