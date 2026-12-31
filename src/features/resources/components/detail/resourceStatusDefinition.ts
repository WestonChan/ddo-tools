import type { ReactNode } from 'react'
import type { ResourceDefinition } from './ResourceCard'
import type { ResourceKind } from './referenceCards'
import type { CardFacts } from './cardFacts'

export function resourceStatusDefinition({
  kind,
  name,
  facts,
  status,
}: {
  kind: ResourceKind
  name: string
  facts: CardFacts
  status: ReactNode
}): ResourceDefinition {
  return { kind, name, facts, sections: { status: [status] } }
}
