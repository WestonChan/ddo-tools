import { fireEvent } from '@testing-library/react'
export function openEveryFold(container: Element): void {
  for (;;) {
    const closed = container.querySelectorAll('.fold__control[aria-expanded="false"]')
    if (closed.length === 0) return
    for (const control of closed)
      if (control.isConnected && control.getAttribute('aria-expanded') === 'false')
        fireEvent.click(control)
  }
}
