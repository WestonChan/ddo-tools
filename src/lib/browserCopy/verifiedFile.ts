import type { PairDescription, PublishedFile } from './pairDescription'

declare const matchesItsDescription: unique symbol

export type VerifiedFile = Uint8Array<ArrayBuffer> & { [matchesItsDescription]: 'by SHA-256' }

export interface VerifiedPair {
  description: PairDescription
  api: VerifiedFile
  database: VerifiedFile
}

export async function verifiedFile(
  published: PublishedFile,
  contents: Uint8Array<ArrayBuffer>,
): Promise<VerifiedFile | null> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', contents))
  const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return sha256 === published.sha256 ? (contents as VerifiedFile) : null
}
