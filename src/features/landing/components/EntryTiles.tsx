import type { JSX } from 'react'
import { Link } from '@tanstack/react-router'
import { HiddenComma } from '../../../components'

export interface CharactersTileSummary {
  characterName: string
  classLabel: string
  raceLabel: string
  pastLifeTotalCount: number
}

const DEFAULT_CHARACTERS_TILE_DESCRIPTION = 'Manage characters, lives, planned builds'

function pastLifeCountLabel(pastLifeCount: number): string {
  return pastLifeCount === 1 ? '1 past life' : `${pastLifeCount} past lives`
}

function charactersTileLines(summary: CharactersTileSummary | null): string[] {
  if (summary === null) return [DEFAULT_CHARACTERS_TILE_DESCRIPTION]
  return [
    summary.characterName,
    summary.raceLabel,
    summary.classLabel,
    summary.pastLifeTotalCount > 0 ? pastLifeCountLabel(summary.pastLifeTotalCount) : '',
  ].filter(Boolean)
}

function EntryTile({
  to,
  title,
  lines,
}: {
  to: '/characters' | '/build-plan' | '/gear' | '/resources'
  title: string
  lines: readonly string[]
}): JSX.Element {
  return (
    <Link to={to} className="landing-tile">
      <span className="landing-tile-title">{title}</span>
      <span className="landing-tile-description">
        {lines.map((line, lineIndex) => (
          <span key={lineIndex} className="landing-tile-line">
            {line}
            {lineIndex < lines.length - 1 && <HiddenComma />}
          </span>
        ))}
      </span>
    </Link>
  )
}

export function EntryTiles({
  activeCharacterSummary,
}: {
  activeCharacterSummary: CharactersTileSummary | null
}): JSX.Element {
  return (
    <nav className="landing-tiles" aria-label="Start">
      <EntryTile
        to="/characters"
        title="Characters & builds"
        lines={charactersTileLines(activeCharacterSummary)}
      />
      <EntryTile
        to="/build-plan"
        title="Build plan"
        lines={['Levels, feats, spells, enhancements']}
      />
      <EntryTile to="/gear" title="Gear" lines={['Gear sets, finder, comparison']} />
      <EntryTile
        to="/resources"
        title="Resources"
        lines={['Browse items, spells, feats, crafting systems']}
      />
    </nav>
  )
}
