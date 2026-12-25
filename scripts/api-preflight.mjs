async function fetchedJson(address, sourceName, options) {
  const response = await fetch(address, { signal: AbortSignal.timeout(15000), ...options })
  if (!response.ok)
    throw new Error(`${sourceName} returned HTTP ${response.status}: ${address.origin}`)
  return response.json().catch((error) => {
    if (!(error instanceof SyntaxError)) throw error
    throw new Error(`${address} did not answer with JSON`, { cause: error })
  })
}

function requireCommit({ api_commit: actualCommit }, expectedCommit) {
  if (expectedCommit && actualCommit !== expectedCommit) {
    throw new Error(`API commit ${actualCommit} does not match ${expectedCommit}`)
  }
}

export async function checkApi(origin, minimumSchema, expectedCommit) {
  const version = await fetchedJson(new URL('/v1/version', origin), 'API preflight', {
    cache: 'no-store',
  })
  if (!Number.isInteger(version.schema_version) || version.schema_version < minimumSchema) {
    throw new Error(
      `API schema ${version.schema_version} is incompatible; expected schema ${minimumSchema} or newer`,
    )
  }
  if (!version.dataset?.upstream_sha)
    throw new Error('API version response has no dataset identity')
  requireCommit(version, expectedCommit)
  return version
}

export async function checkPublishedCopy(publishedAddress, readableAnswerShapes, expectedCommit) {
  const description = await fetchedJson(
    new URL('latest.json', publishedAddress),
    'The published copy',
  )
  if (description.answer_shapes !== readableAnswerShapes) {
    throw new Error(
      `The published copy has answer shapes ${description.answer_shapes}, and this site reads ${readableAnswerShapes}. Capture src/lib/api/openapi/v1.json again, or start with --api`,
    )
  }
  requireCommit(description, expectedCommit)
  return description
}
