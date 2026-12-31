import type { JSX } from 'react'
import { SearchText } from '../../../../components'
import { countLabel } from './countLabel'

export function CardCount({ count, noun }: { count: number; noun?: string }): JSX.Element {
  return <SearchText text={noun ? countLabel(count, noun) : count.toLocaleString('en-US')} />
}
