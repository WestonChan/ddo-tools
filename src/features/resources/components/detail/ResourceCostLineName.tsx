import type { JSX } from 'react'
import type { CostLine } from '../../../../lib/costLine'
import type { OpenItem } from './useOpenItemFromCard'
import type { ItemDefinitionOwner, NameCard } from './cardReferences'
import { COST_LINE_TARGETS } from './costLineTargets'
import { ReferenceName } from './ReferenceName'

interface CostLineNameProps {
  line: CostLine
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}

function costLineCard({ line, owner, onOpenItem }: CostLineNameProps): NameCard {
  const kind = Object.hasOwn(COST_LINE_TARGETS, line.kind) ? COST_LINE_TARGETS[line.kind] : null
  if (!kind) return { cardless: 'noServedDetail' }
  if (kind === 'item') return { kind, slug: line.slug, onOpenItem }
  if (!owner) return { cardless: 'noServedOwner' }
  return { kind, name: line.name, slug: line.slug, owner, onOpenItem }
}

export function ResourceCostLineName(props: CostLineNameProps): JSX.Element {
  return (
    <ReferenceName card={costLineCard(props)} hasInlineText>
      {props.line.name}
    </ReferenceName>
  )
}
