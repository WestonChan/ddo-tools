import { Fragment, type JSX, type ReactNode } from 'react'
import { SearchText, type LedgerCell } from '../../../../components'
import type { Note } from '../../queries/notes'
import { NoteMarker } from './NoteMarker'

export function EffectRowLabel({
  name,
  notes,
  nameProps,
}: {
  name: string
  notes: readonly Note[]
  nameProps?: LedgerCell['nameProps']
}): JSX.Element {
  if (notes.length === 0)
    return (
      <CardName nameProps={nameProps}>
        <SearchText text={name} />
      </CardName>
    )
  const lastWordStart = name.search(/\S+\s*$/)
  const split = Math.max(0, lastWordStart)
  return (
    <span className="resources-noted-label">
      <CardName nameProps={nameProps}>
        <SearchText text={name} end={split} />
        <span className="resources-noted-label__last-word">
          <span>
            <SearchText text={name} start={split} />
          </span>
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
  nameProps?: LedgerCell['nameProps']
  children: ReactNode
}): JSX.Element {
  return nameProps ? (
    <span className="resources-hover-anchor" data-card-name="" {...nameProps}>
      {children}
    </span>
  ) : (
    <>{children}</>
  )
}
