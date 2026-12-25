import { createHash } from 'node:crypto'
import { isRecord } from '../lib/isRecord'

const PROSE_KEYS = ['description', 'summary', 'example', 'examples']

interface ApiDocument {
  paths: Record<string, { get: { parameters?: unknown; responses?: unknown } }>
  components: { schemas: unknown }
}

function mappedInKeyOrder(
  node: Record<string, unknown>,
  toShape: (key: string, value: unknown) => unknown,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.keys(node)
      .sort()
      .map((key) => [key, toShape(key, node[key])]),
  )
}

function withoutProse(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(withoutProse)
  if (!isRecord(node)) return node
  const shapeEntries = Object.entries(node).filter(([key]) => !PROSE_KEYS.includes(key))
  return mappedInKeyOrder(Object.fromEntries(shapeEntries), (key, value) =>
    key === 'properties' ? eachWithoutProse(value) : withoutProse(value),
  )
}

function eachWithoutProse(nodesByName: unknown): unknown {
  return isRecord(nodesByName)
    ? mappedInKeyOrder(nodesByName, (_name, node) => withoutProse(node))
    : withoutProse(nodesByName)
}

export function answerShapes(document: ApiDocument): string {
  const paths = mappedInKeyOrder(document.paths, (route) => {
    const { parameters = null, responses = null } = document.paths[route].get
    return withoutProse({ parameters, responses })
  })
  const shapes = { paths, schemas: eachWithoutProse(document.components.schemas) }
  return createHash('sha256').update(JSON.stringify(shapes)).digest('hex')
}
