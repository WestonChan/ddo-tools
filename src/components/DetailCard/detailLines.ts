import type { CSSProperties } from 'react'

export const DETAIL_LINES = {
  nameStartPx: 48,
  choiceLineIndentPx: 14,
  endGutterPx: 32,
  surfaceBleedPx: 8,
} as const

export const DETAIL_LINE_PROPERTIES: CSSProperties & Record<`--detail-${string}`, string> = {
  '--detail-name-start': `${DETAIL_LINES.nameStartPx}px`,
  '--detail-choice-line-indent': `${DETAIL_LINES.choiceLineIndentPx}px`,
  '--detail-end-gutter': `${DETAIL_LINES.endGutterPx}px`,
  '--detail-surface-bleed': `${DETAIL_LINES.surfaceBleedPx}px`,
}
