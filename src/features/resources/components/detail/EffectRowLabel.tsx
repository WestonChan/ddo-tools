import { Fragment, type JSX } from 'react'
import type { Note } from '../../queries/notes'
import { NoteMarker } from './NoteMarker'

export function EffectRowLabel({
  name,
  notes,
}: {
  name: string
  notes: readonly Note[]
}): JSX.Element {
  if (notes.length === 0) return <>{name}</>
  const lastWordStart = name.search(/\S+\s*$/)
  const leadingWords = lastWordStart > 0 ? name.slice(0, lastWordStart) : ''
  const lastWord = lastWordStart > 0 ? name.slice(lastWordStart) : name
  return (
    <span className="resources-noted-label">
      {leadingWords}
      <span className="resources-noted-label__last-word">
        {lastWord}
        {notes.map((note, index) => (
          <Fragment key={index}>
            {' '}
            <NoteMarker note={note} />
          </Fragment>
        ))}
      </span>
    </span>
  )
}
