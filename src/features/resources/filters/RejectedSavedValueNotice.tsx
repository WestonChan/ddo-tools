import type { JSX } from 'react'
import { StatusNotice } from '../../../components'

interface RejectedSavedValueNoticeProps {
  label: string
  valueLabel: string
  onRemove: () => void
}

export function RejectedSavedValueNotice({
  label,
  valueLabel,
  onRemove,
}: RejectedSavedValueNoticeProps): JSX.Element {
  return (
    <StatusNotice
      heading={`${label}: "${valueLabel}" is no longer in the game data.`}
      hint="It was renamed or removed since you saved this filter."
      actions={
        <button type="button" className="btn-primary-sm" onClick={onRemove}>
          Remove from {label}
        </button>
      }
    />
  )
}
