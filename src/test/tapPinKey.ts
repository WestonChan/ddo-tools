import { fireEvent } from '@testing-library/react'

export function tapPinKey(target: Element | Document): void {
  fireEvent.keyDown(target, { key: 'Alt', altKey: true })
  fireEvent.keyUp(target, { key: 'Alt' })
}
