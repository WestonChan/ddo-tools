import { StrictMode } from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { ACCENT_PRESETS, applyAccent } from '../lib/accent'
import { useAccentColoredFavicon } from './useAccentColoredFavicon'

function AccentColoredFaviconHarness(): null {
  useAccentColoredFavicon()
  return null
}

function queryFaviconLink(): HTMLLinkElement | null {
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]')
}

function expectFaviconFill(link: HTMLLinkElement, color: string): void {
  expect(link.href.startsWith('data:image/svg+xml,')).toBe(true)
  expect(decodeURIComponent(new URL(link.href).pathname)).toContain(`fill="${color}"`)
}

describe('useAccentColoredFavicon', () => {
  beforeEach(() => {
    document.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove())
    document.documentElement.removeAttribute('style')
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('creates a <link rel="icon"> with the default accent when --accent is absent', () => {
    expect(queryFaviconLink()).toBeNull()
    render(<AccentColoredFaviconHarness />)

    const link = queryFaviconLink()
    expect(link).not.toBeNull()
    expect(link!.type).toBe('image/svg+xml')
    expectFaviconFill(link!, ACCENT_PRESETS[0].ramp[400])
  })

  it('reuses the existing <link rel="icon"> if one is present in the head', () => {
    const preset = ACCENT_PRESETS[1]
    applyAccent(preset.name)
    const existingFaviconLink = document.createElement('link')
    existingFaviconLink.rel = 'icon'
    existingFaviconLink.type = 'image/svg+xml'
    existingFaviconLink.href = 'about:blank'
    document.head.appendChild(existingFaviconLink)

    render(<AccentColoredFaviconHarness />)

    expect(document.querySelectorAll('link[rel="icon"]')).toHaveLength(1)
    expect(queryFaviconLink()).toBe(existingFaviconLink)
    expectFaviconFill(existingFaviconLink, preset.ramp[400])
  })

  it('redraws the accent in StrictMode without revoking any favicon URL', async () => {
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL')
    const { unmount } = render(
      <StrictMode>
        <AccentColoredFaviconHarness />
      </StrictMode>,
    )
    const link = queryFaviconLink()!
    const initialHref = link.href

    const preset = ACCENT_PRESETS[1]
    applyAccent(preset.name)
    expect(getComputedStyle(document.documentElement).getPropertyValue('--accent')).toBe(
      preset.ramp[400],
    )
    await waitFor(() => expect(link.href).not.toBe(initialHref))
    unmount()

    expect(revokeObjectUrl).not.toHaveBeenCalled()
    expectFaviconFill(link, preset.ramp[400])
  })
})
