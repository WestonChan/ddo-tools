import { manifest } from './api-captures.mjs'
import { capturedAnswer, capturedRequest } from '../src/test/capturedAnswer.ts'

function withUniformEncoding(address) {
  const { pathname, searchParams } = new URL(address, 'https://captured-api.invalid')
  return `${pathname}?${searchParams}`
}

const fileByAddress = new Map(
  Object.keys(manifest).map((file) => [withUniformEncoding(capturedRequest(file).path), file]),
)

function answerTo(address) {
  const file = fileByAddress.get(withUniformEncoding(address))
  if (file) return capturedAnswer(file)
  const error = `No capture answers ${address}. Route it in the test, or capture it in scripts/api-captures.mjs`
  return { status: 501, contentType: 'application/json', body: JSON.stringify({ error }) }
}

function answerFromCaptures(server) {
  server.middlewares.use((request, response, next) => {
    if (!request.url.startsWith('/v1/')) return next()
    const { status, contentType, body } = answerTo(request.url)
    response.writeHead(status, { 'content-type': contentType }).end(body)
  })
}

export const capturedApi = {
  name: 'captured-api',
  configureServer: answerFromCaptures,
  configurePreviewServer: answerFromCaptures,
}
