import { useSyncExternalStore, type JSX } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import type { DownloadProgress } from '../lib/browserCopy/copyMessages'
import { currentAnswerer, subscribeToAnswerer } from '../lib/browserCopy/copyReport'
import './GameDataDownloadLine.css'

const BYTES_PER_MEGABYTE = 1_000_000

export function GameDataDownloadLine(): JSX.Element | null {
  const answerer = useSyncExternalStore(subscribeToAnswerer, currentAnswerer, currentAnswerer)
  return answerer.kind === 'opening-copy' ? <AwaitedDownload download={answerer.download} /> : null
}

function AwaitedDownload({ download }: { download: DownloadProgress | null }): JSX.Element {
  const isGameDataAwaited = useIsFetching() > 0
  const downloadToShow = isGameDataAwaited ? download : null
  const nextVisit = downloadToShow?.isInMemory ? '' : ' Your next visit will be faster.'
  return (
    <>
      <span role="status" className="sr-only">
        {downloadToShow && `Downloading game data.${nextVisit}`}
      </span>
      {downloadToShow && (
        <p className="game-data-download-line" aria-hidden="true">
          Downloading game data: {megabytes(downloadToShow.receivedBytes)} of{' '}
          {megabytes(downloadToShow.totalBytes)} MB.{nextVisit}
        </p>
      )}
    </>
  )
}

function megabytes(byteCount: number): string {
  return (byteCount / BYTES_PER_MEGABYTE).toFixed(1)
}
