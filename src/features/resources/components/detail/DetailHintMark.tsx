import { useContext, type ComponentProps, type JSX } from 'react'
import { HintMark } from '../../../../components'
import { HintMarkContext } from '../../contexts/HintMarkContext'

export function DetailHintMark({
  text,
  words,
  hasTabStop,
  ...attributes
}: ComponentProps<typeof HintMark>): JSX.Element {
  return useContext(HintMarkContext) === 'ownClick' ? (
    <HintMark words={words} text={text} hasTabStop={hasTabStop} {...attributes} />
  ) : (
    <span {...attributes} data-tip={text} />
  )
}
