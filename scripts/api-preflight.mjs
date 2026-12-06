export async function checkApi(origin, minimumSchema, expectedCommit) {
  const response = await fetch(new URL('/v1/version', origin), {
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`API preflight returned HTTP ${response.status}: ${origin}`)
  const version = await response.json()
  if (!Number.isInteger(version.schema_version) || version.schema_version < minimumSchema) {
    throw new Error(
      `API schema ${version.schema_version} is incompatible; expected schema ${minimumSchema} or newer`,
    )
  }
  if (!version.dataset?.upstream_sha)
    throw new Error('API version response has no dataset identity')
  if (expectedCommit && version.api_commit !== expectedCommit) {
    throw new Error(`API commit ${version.api_commit} does not match ${expectedCommit}`)
  }
  return version
}
