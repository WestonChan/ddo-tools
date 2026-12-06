import { expect, it, vi } from 'vitest'
import { GalleryQueryClient } from './GalleryQueryClient'
import { socketChoicesQueryOptions } from '../queries/useSocketChoices'
import { gallerySlug } from './galleryItems'

it('rejects unseeded queries locally even when a caller supplies a fetcher', async () => {
  const client = new GalleryQueryClient()
  const fetcher = vi.fn().mockResolvedValue('network result')
  await expect(
    client.fetchQuery({ queryKey: ['not-in-the-gallery'], queryFn: fetcher }),
  ).rejects.toThrow('Unseeded gallery query')
  expect(fetcher).not.toHaveBeenCalled()
})

it('answers unknown picker addresses and match filters with an empty seed', async () => {
  const client = new GalleryQueryClient()
  const options = socketChoicesQueryOptions(
    { kind: 'augment', slotLabel: 'blue', systemSlug: gallerySlug('unseeded-system') },
    'arbitrary search',
    { bonus: ['unseeded filter'], include_crafting: true },
  )
  const fetcher = vi.fn().mockResolvedValue(['network result'])
  await expect(client.fetchQuery({ ...options, queryFn: fetcher })).resolves.toEqual([])
  expect(fetcher).not.toHaveBeenCalled()
})
