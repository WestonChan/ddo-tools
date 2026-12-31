import type { JSX } from 'react'
import { SearchText } from '../../../../components'
import { countLabel } from './countLabel'

export function CardNumber({ value, noun }: { value: number; noun?: string }): JSX.Element {
  return <SearchText text={noun ? countLabel(value, noun) : value.toLocaleString('en-US')} />
}
