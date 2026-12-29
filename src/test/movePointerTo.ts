import { fireEvent } from '@testing-library/react'

let position = 0

export function movePointerTo(element: Element, clientY = ++position, pointerType = 'mouse'): void {
  const coordinates = { pointerType, clientX: 10, clientY }
  fireEvent.pointerMove(element, coordinates)
}
