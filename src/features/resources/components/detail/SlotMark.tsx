import { Diamond } from 'lucide-react'
import type { JSX } from 'react'
import { AugmentSlotDisplay } from '../../../../components'
import type { EffectRow } from './effectRows'

export function SlotMark({ row }: { row: EffectRow }): JSX.Element | null {
  const socket = row.socket
  if (!socket) return null
  return socket.definition.kind === 'augment_socket' ? (
    <AugmentSlotDisplay
      family="standard"
      label={socket.definition.label}
      name={socket.displayName}
      isNamedByAdjacentText
    />
  ) : (
    <Diamond
      size={12}
      aria-hidden
      className={`resources-slot-mark${socket.isEmpty ? '' : ' resources-slot-mark--filled'}`}
    />
  )
}
