import { Fragment, type JSX, type ReactNode } from 'react'
import { SearchText, type HoverCardAnchor } from '../../../../components'
import type { Note } from '../../queries/notes'
import { NoteMarker } from './NoteMarker'

export function EffectRowLabel({
  name,
  notes,
  words,
  noteWords = words,
  nameProps,
}: {
  name: string
  notes: readonly Note[]
  words?: readonly string[]
  noteWords?: readonly string[]
  nameProps?: HoverCardAnchor['nameProps']
}): JSX.Element {
  if (notes.length === 0)
    return (
      <CardName nameProps={nameProps}>
        <SearchText text={name} words={words} />
      </CardName>
    )
  const lastWordStart = name.search(/\S+\s*$/)
  const split = Math.max(0, lastWordStart)
  return (
    <span className="resources-noted-label">
      <CardName nameProps={nameProps}>
        <SearchText text={name} words={words} end={split} />
        <span className="resources-noted-label__last-word">
          <span>
            <SearchText text={name} words={words} start={split} />
          </span>
          {notes.map((note, index) => (
            <Fragment key={index}>
              {' '}
              <NoteMarker note={note} words={noteWords} />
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
