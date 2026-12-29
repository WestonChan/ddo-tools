import { manifest } from './api-captures.mjs'
import { capturedAnswer, capturedRequest } from '../src/test/capturedAnswer.ts'

function withUniformEncoding(address) {
  const { pathname, searchParams } = new URL(address, 'https://captured-api.invalid')
  return `${pathname}?${searchParams}`
}

const fileByAddress = new Map(
  Object.keys(manifest).map((file) => [withUniformEncoding(capturedRequest(file).path), file]),
)

function refusalFor(address) {
  const error = `No capture answers ${address}. Route it in the test, or capture it in scripts/api-captures.mjs`
  return { status: 501, contentType: 'application/json', body: JSON.stringify({ error }) }
}

export const CAPTURE_REFUSALS_PATH = '/__capture_refusals'

function answerFromCaptures(server) {
  const refusals = []
  server.middlewares.use((request, response, next) => {
    if (request.url === CAPTURE_REFUSALS_PATH) {
      if (!refusals.length) return response.writeHead(204).end()
      return response.writeHead(500, { 'content-type': 'text/plain' }).end(refusals.join('\n'))
    }
    if (!request.url.startsWith('/v1/')) return next()
    const file = fileByAddress.get(withUniformEncoding(request.url))
    if (!file) refusals.push(`${request.url} from ${request.headers.referer || 'unknown page'}`)
    const { status, contentType, body } = file ? capturedAnswer(file) : refusalFor(request.url)
    response.writeHead(status, { 'content-type': contentType }).end(body)
  })
}

export const capturedApi = {
  name: 'captured-api',
  configureServer: answerFromCaptures,
  configurePreviewServer: answerFromCaptures,
}
