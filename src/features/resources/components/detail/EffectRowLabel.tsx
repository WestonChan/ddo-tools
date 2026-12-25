import { Fragment, type JSX, type ReactNode } from 'react'
import type { HoverCardAnchor } from '../../../../components'
import type { Note } from '../../queries/notes'
import { NoteMarker } from './NoteMarker'

export function EffectRowLabel({
  name,
  notes,
  nameProps,
}: {
  name: string
  notes: readonly Note[]
  nameProps?: HoverCardAnchor['nameProps']
}): JSX.Element {
  if (notes.length === 0) return <CardName nameProps={nameProps}>{name}</CardName>
  const lastWordStart = name.search(/\S+\s*$/)
  const leadingWords = lastWordStart > 0 ? name.slice(0, lastWordStart) : ''
  const lastWord = lastWordStart > 0 ? name.slice(lastWordStart) : name
  return (
    <span className="resources-noted-label">
      <CardName nameProps={nameProps}>
        {leadingWords}
        <span className="resources-noted-label__last-word">
          <span>{lastWord}</span>
          {notes.map((note, index) => (
            <Fragment key={index}>
              {' '}
              <NoteMarker note={note} />
            </Fragment>
          ))}
        </span>
      </CardName>
    </span>
  )
}

function CardName({
  nameProps,
  children,
}: {
  nameProps?: HoverCardAnchor['nameProps']
  children: ReactNode
}): JSX.Element {
  return nameProps ? (
    <span className="resources-hover-anchor" {...nameProps}>
      {children}
    </span>
  ) : (
    <>{children}</>
  )
}
