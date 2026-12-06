import type { JSX } from 'react'
import { ChevronDown } from 'lucide-react'
import './Select.css'

export function Select({
  label,
  value,
  options,
  onChange,
  isDisabled,
}: {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
  isDisabled?: boolean
}): JSX.Element {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={isDisabled}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={12} aria-hidden />
    </span>
  )
}
