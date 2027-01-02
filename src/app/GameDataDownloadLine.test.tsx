import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { JSX } from 'react'
import { reportAnswerer, type GameDataAnswerer } from '../lib/browserCopy/copyReport'
import { GameDataDownloadLine } from './GameDataDownloadLine'

afterEach(() => {
  act(() => reportAnswerer({ kind: 'chosen-api' }))
})

let finishQuery: () => void = () => {}

function WaitingList(): JSX.Element {
  useQuery({
    queryKey: ['items'],
    queryFn: () =>
      new Promise<string>((resolve) => {
        finishQuery = () => resolve('items')
      }),
  })
  return <p>Items</p>
}

function renderShell(content: JSX.Element): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GameDataDownloadLine />
      {content}
    </QueryClientProvider>,
  )
}

function report(answerer: GameDataAnswerer): void {
  act(() => reportAnswerer(answerer))
}

function reportDownload(receivedBytes: number): void {
  report({ kind: 'opening-copy', download: { receivedBytes, totalBytes: 7_158_145 } })
}

function visibleLine(): string | null {
  return document.querySelector('.game-data-download-line')?.textContent ?? null
}

it('shows how far the first download is while something waits for it', () => {
  renderShell(<WaitingList />)
  report({ kind: 'opening-copy', download: null })
  expect(visibleLine()).toBeNull()
  reportDownload(0)
  expect(visibleLine()).toBe(
    'Downloading game data: 0.0 of 7.2 MB. Your next visit will be faster.',
  )
  reportDownload(3_249_999)
  expect(visibleLine()).toContain('3.2 of 7.2 MB')
  report({ kind: 'copy', version: { apiCommit: '18e528f', builtAt: '2026-12-25T02:32:35Z' } })
  expect(visibleLine()).toBeNull()
})

it('tells a screen reader once, not at every change', () => {
  renderShell(<WaitingList />)
  report({ kind: 'opening-copy', download: null })
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  reportDownload(100_000)
  expect(screen.getByRole('status')).toHaveTextContent(
    /^Downloading game data\. Your next visit will be faster\.$/,
  )
  reportDownload(5_000_000)
  expect(screen.getByRole('status')).toHaveTextContent(
    /^Downloading game data\. Your next visit will be faster\.$/,
  )
  expect(document.querySelector('.game-data-download-line')).toHaveAttribute('aria-hidden', 'true')
})

it('makes no promise about the next visit when downloading to memory', () => {
  renderShell(<WaitingList />)
  report({
    kind: 'opening-copy',
    download: { receivedBytes: 0, totalBytes: 7_158_145, isInMemory: true },
  })
  expect(visibleLine()).toBe('Downloading game data: 0.0 of 7.2 MB.')
  expect(screen.getByRole('status').textContent).toBe('Downloading game data.')
})

it('shows nothing on a page that waits for no game data', () => {
  renderShell(<p>Settings</p>)
  reportDownload(3_200_000)
  expect(visibleLine()).toBeNull()
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})

it('goes once nothing waits any more', async () => {
  renderShell(<WaitingList />)
  reportDownload(3_200_000)
  expect(visibleLine()).not.toBeNull()
  finishQuery()
  await waitFor(() => expect(visibleLine()).toBeNull())
})
