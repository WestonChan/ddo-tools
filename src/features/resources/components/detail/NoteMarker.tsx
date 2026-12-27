import type { JSX } from 'react'
import type { Note, NoteKind } from '../../queries/notes'
import { SearchText } from '../../../../components'
import { DetailHintMark } from './DetailHintMark'
import './NoteMarker.css'

const NOTE_PRESENTATION: Record<NoteKind, { label: string; symbol: string }> = {
  game_bug: { label: 'Bug', symbol: '!' },
  unverified: { label: 'Unverified', symbol: '?' },
}

export function NoteMarker({
  note,
  words = [],
}: {
  note: Note
  words?: readonly string[]
}): JSX.Element {
  const { label, symbol } = NOTE_PRESENTATION[note.kind]
  const marker = `${symbol} ${label}`
  const value = note.kind === 'game_bug' ? note.intended : note.assumed
  const valueText = typeof value === 'string' ? value : JSON.stringify(value)
  const valueLabel = note.kind === 'game_bug' ? 'Intended' : 'Assumed'
  return (
    <span>
      <DetailHintMark
        className="resources-note-marker focus-ring-proxy"
        text={`${note.text}\n${valueLabel}: ${valueText}`}
        words={words}
        hasTabStop
        data-note-kind={note.kind}
      >
        <SearchText text={marker} hint={note.text} words={words} />
      </DetailHintMark>
    </span>
  )
}

export function NoteBadges({
  notes,
  words,
}: {
  notes: readonly Note[]
  words?: readonly string[]
}): JSX.Element {
  return (
    <>
      {notes.map((note, index) => (
        <span key={index} className="resources-chip">
          <NoteMarker note={note} words={words} />
        </span>
      ))}
    </>
  )
}
