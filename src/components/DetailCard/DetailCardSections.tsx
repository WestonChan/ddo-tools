import type { ComponentType, ReactNode } from 'react'

export type DetailCardVariant = 'pane' | 'hover'

export interface DetailCardFact {
  label: string
  value?: ReactNode
}

export interface DetailCardWikiLink {
  href?: string | null
  pageName: string
}

export interface DetailCardDefinition {
  search?: { words: readonly string[] } | null
  kicker: ReactNode
  name: ReactNode
  wikiLink?: DetailCardWikiLink
  titleId?: string
  badges?: ReactNode
  facts: readonly DetailCardFact[]
  sections: readonly DetailCardSectionContent[]
  paneActions?: ReactNode
  paneFooter?: ReactNode
  cardFooter?: ReactNode
}

type DetailCardSectionFolding =
  | { heading?: ReactNode; foldSummary?: never; briefEntryLimit?: number }
  | {
      heading: string
      foldSummary: { open: ReactNode; closed: ReactNode }
      briefEntryLimit?: never
    }

export type DetailCardSectionDefinition<Entry> = DetailCardSectionFolding & {
  key: string
  instanceKey?: string
  entries: readonly Entry[]
  FullView: ComponentType<{ entries: readonly Entry[] }>
  BriefView?: ComponentType<{ entries: readonly Entry[] }>
}

export type DetailCardSectionContent = DetailCardSectionDefinition<unknown>

export function detailCardSection<Entry>(
  definition: DetailCardSectionDefinition<Entry>,
): DetailCardSectionContent {
  return {
    ...definition,
    FullView: definition.FullView as ComponentType<{ entries: readonly unknown[] }>,
    BriefView: definition.BriefView as ComponentType<{ entries: readonly unknown[] }> | undefined,
  }
}
