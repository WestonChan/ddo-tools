import { afterEach, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { ApiNote } from '../../../../lib/api'
import plagueWolfResponse from '../../queries/fixtures/feat-wild-shape-plague-wolf.json'
import smallbladeResponse from '../../queries/fixtures/item-cutthroats-smallblade-level-8.json'
import { toNotes } from '../../queries/notes'
import { EffectRowLabel } from './EffectRowLabel'

afterEach(cleanup)

const notes = [
  ...toNotes({ notes: plagueWolfResponse.notes as ApiNote[] }, '/v1/feats/example'),
  ...toNotes({ notes: smallbladeResponse.notes as ApiNote[] }, '/v1/items/example'),
]

it('keeps the last word with every note marker without changing the label text', () => {
  for (const [name, leadingWords, lastWord] of [
    ['Elemental Resistance', 'Elemental ', 'Resistance'],
    ['Charisma', '', 'Charisma'],
    ['Greater  Elemental Resistance ', 'Greater  Elemental ', 'Resistance '],
    ['', '', ''],
  ]) {
    const { container, unmount } = render(<EffectRowLabel name={name} notes={notes} />)
    const markers = Array.from(container.querySelectorAll('.resources-note-marker'))
    expect(markers).toHaveLength(notes.length)
    const lastWordGroup = markers[0].parentElement!.parentElement!
    expect(lastWordGroup.parentElement).toBe(container.firstElementChild)
    expect(lastWordGroup.firstChild?.textContent).toBe(lastWord || ' ')
    expect(lastWordGroup.textContent).toBe(`${lastWord} ! Bug ? Unverified`)
    expect(markers.every((marker) => marker.parentElement?.parentElement === lastWordGroup)).toBe(
      true,
    )
    expect(container.firstElementChild!.firstChild?.textContent).toBe(
      leadingWords || lastWordGroup.textContent,
    )
    expect(container.textContent).toBe(`${name} ! Bug ? Unverified`)
    unmount()
  }
})

it('leaves an unnoted name as bare text, including an empty name', () => {
  for (const name of ['Elemental Resistance', 'Charisma', '']) {
    const { container, unmount } = render(<EffectRowLabel name={name} notes={[]} />)
    expect(container.children).toHaveLength(0)
    expect(container.textContent).toBe(name)
    unmount()
  }
})
