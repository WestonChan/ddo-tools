import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { ItemHeaderActions } from './ItemHeaderActions'

afterEach(() => {
  cleanup()
})

describe('ItemHeaderActions linked wiki window chip', () => {
  it('shows a hint on the disabled Link wiki chip', () => {
    render(<ItemHeaderActions name="Voice of the Master" />)
    const chip = screen.getByRole('button', { name: 'Link wiki' })
    expect(chip).toBeDisabled()
    expect(chip.parentElement).toHaveAttribute('data-tip', 'Linked wiki window is coming later')
    expect(screen.queryByRole('link', { name: /DDO Wiki/ })).toBeNull()
    expect(screen.getByRole('link', { name: /Report a mismatch/ }).parentElement).toHaveAttribute(
      'data-tip',
      'Report a mismatch',
    )
  })
})
