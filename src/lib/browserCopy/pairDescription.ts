import { isRecord } from '../isRecord.ts'
import { READABLE_ANSWER_SHAPES, READABLE_COPY_FORMAT } from './readableCopy.ts'

export interface PublishedFile {
  file: string
  sha256: string
  bytes: number
  unpacked_bytes: number
}

export interface PairDescription {
  format: number
  answer_shapes: string
  api: PublishedFile
  database: PublishedFile
  api_commit: string
  dataset: { built_at: string }
}

export type PairRefusal = 'unknown-format' | 'other-answer-shapes' | 'malformed-description'

export type ReadPairDescription =
  { description: PairDescription; refusal: null } | { description: null; refusal: PairRefusal }

const PUBLISHED_FILE_NAME = /^[\w-]+\.bin$/
const SHA256 = /^[0-9a-f]{64}$/

export function readPublishedDescription(
  candidate: unknown,
  readableShapes = READABLE_ANSWER_SHAPES,
): ReadPairDescription {
  const top = readPairDescription(candidate, readableShapes)
  if (top.description || !isRecord(candidate) || !Array.isArray(candidate.earlier_pairs)) return top
  for (const earlier of candidate.earlier_pairs) {
    const pair = readPairDescription(earlier, readableShapes)
    if (pair.description) return pair
  }
  return top
}

export function readPairDescription(
  candidate: unknown,
  readableShapes = READABLE_ANSWER_SHAPES,
): ReadPairDescription {
  if (!isRecord(candidate) || typeof candidate.format !== 'number')
    return refused('malformed-description')
  if (candidate.format !== READABLE_COPY_FORMAT) return refused('unknown-format')
  if (!hasPairFields(candidate)) return refused('malformed-description')
  if (candidate.answer_shapes !== readableShapes) return refused('other-answer-shapes')
  return { description: candidate, refusal: null }
}

function refused(refusal: PairRefusal): ReadPairDescription {
  return { description: null, refusal }
}

function hasPairFields(
  candidate: Record<string, unknown>,
): candidate is Record<string, unknown> & PairDescription {
  const { answer_shapes, api, database, api_commit, dataset } = candidate
  return (
    isFilledText(answer_shapes) &&
    isPublishedFile(api) &&
    isPublishedFile(database) &&
    api.file !== database.file &&
    isFilledText(api_commit) &&
    isRecord(dataset) &&
    isFilledText(dataset.built_at)
  )
}

function isPublishedFile(candidate: unknown): candidate is PublishedFile {
  return (
    isRecord(candidate) &&
    isTextLike(candidate.file, PUBLISHED_FILE_NAME) &&
    isTextLike(candidate.sha256, SHA256) &&
    isByteCount(candidate.bytes) &&
    isByteCount(candidate.unpacked_bytes)
  )
}

function isFilledText(candidate: unknown): candidate is string {
  return typeof candidate === 'string' && candidate !== ''
}

function isTextLike(candidate: unknown, pattern: RegExp): candidate is string {
  return typeof candidate === 'string' && pattern.test(candidate)
}

function isByteCount(candidate: unknown): candidate is number {
  return Number.isSafeInteger(candidate) && (candidate as number) > 0
}
