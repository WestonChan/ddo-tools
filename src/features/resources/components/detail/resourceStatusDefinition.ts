import type { ReactNode } from 'react'
import type { ResourceDefinition } from './ResourceCard'
import type { ResourceKind } from './referenceCards'

export function resourceStatusDefinition({
  kind,
  name,
  status,
}: {
  kind: ResourceKind
  name: string
  status: ReactNode
}): ResourceDefinition {
  return { kind, name, facts: {}, sections: { status: [status] } }
}
