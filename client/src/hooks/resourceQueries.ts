import type { QueryClient } from '@tanstack/react-query'
import { refreshCache } from '../api'

/**
 * React Query keys of the data loaded per resource. A change to a resource invalidates its
 * key (after `refreshCache` of its path, so the re-fetch doesn't get the browser's copy).
 * The shared data (cards, packs, ...) has its keys in `UiStoreQueries`.
 */
export const ResourceQueries = {
  card: (cardId: string) => ['card', cardId] as const,
  deck: (deckId: string) => ['deck', deckId] as const,
  decklist: (decklistId: string) => ['decklist', decklistId] as const,
  decklistComments: (decklistId: string) => ['decklist-comments', decklistId] as const,
  // For a deck: its clan and role; without them, the format's rules only
  formatLegality: (formatId: string, deck?: { clan: string; role: string }) =>
    ['format-legality', formatId, deck ?? null] as const,
  cardLegality: (cardId: string) => ['card-legality', cardId] as const,
  // Prefixes, for invalidating all of them after cards, packs or formats changed
  allFormatLegalities: ['format-legality'] as const,
  allCardLegalities: ['card-legality'] as const,
  auth0Config: ['auth0-config'] as const,
  betaUrl: ['beta-url'] as const,
}

/**
 * After cards changed on the server: the browser's copies of their pages first, then their
 * queries, so the re-fetch gets the new data. Card pages that are open load again.
 */
export async function refreshCards(queryClient: QueryClient, cardIds: string[]): Promise<void> {
  await refreshCache(...cardIds.map((cardId) => `/cards/${cardId}`))
  await Promise.all(
    cardIds.map((cardId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.card(cardId) })
    )
  )
}

/**
 * After decks or decklists changed on the server: the browser's copies of their pages
 * first, then their queries. `/decklists/{deckId}` is the deck's latest version, so it
 * counts as a decklist of each deck.
 */
export async function refreshDecks(
  queryClient: QueryClient,
  deckIds: string[],
  decklistIds: string[]
): Promise<void> {
  const allDecklistIds = [...deckIds, ...decklistIds]
  await refreshCache(
    ...deckIds.map((deckId) => `/decks/${deckId}`),
    ...allDecklistIds.map((decklistId) => `/decklists/${decklistId}`)
  )
  await Promise.all([
    ...deckIds.map((deckId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.deck(deckId) })
    ),
    ...allDecklistIds.map((decklistId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.decklist(decklistId) })
    ),
  ])
}
