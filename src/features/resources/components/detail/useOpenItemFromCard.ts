import { useNavigate } from '@tanstack/react-router'
import { useClearHoverCards } from '../../../../components'
import type { Slug } from '../../../../lib/api'
import { resourcePath } from '../../../../lib/resourcePaths'

export type OpenItem = (slug: Slug, name: string) => void

export function useOpenItemFromCard(onOpenItem?: OpenItem): OpenItem {
  const navigate = useNavigate()
  const clearCards = useClearHoverCards()
  return (slug, name) => {
    clearCards()
    if (onOpenItem) onOpenItem(slug, name)
    else void navigate({ to: resourcePath('items', slug) })
  }
}
