import type { QueryClient } from '@tanstack/react-query'
import { refreshCache } from '../api'

// Call `refreshCache` for a changed resource's path before invalidating its key, otherwise
// the refetch gets the browser's stale copy. The shared data's keys are in `UiStoreQueries`.
export const ResourceQueries = {
  card: (cardId: string) => ['card', cardId] as const,
  deck: (deckId: string) => ['deck', deckId] as const,
  allDecks: ['deck'] as const,
  userDecks: (userId: string) => ['user-decks', userId] as const,
  allUserDecks: ['user-decks'] as const,
  decklist: (decklistId: string) => ['decklist', decklistId] as const,
  allDecklists: ['decklist'] as const,
  decklistComments: (decklistId: string) => ['decklist-comments', decklistId] as const,
  allDecklistComments: ['decklist-comments'] as const,
  formatLegality: (formatId: string, deck?: { clan: string; role: string }) =>
    ['format-legality', formatId, deck ?? null] as const,
  cardLegality: (cardId: string) => ['card-legality', cardId] as const,
  allFormatLegalities: ['format-legality'] as const,
  allCardLegalities: ['card-legality'] as const,
  auth0Config: ['auth0-config'] as const,
  betaUrl: ['beta-url'] as const,
  collection: (userId: string) => ['collection', userId] as const,
}

export async function refreshCards(queryClient: QueryClient, cardIds: string[]): Promise<void> {
  await refreshCache(...cardIds.map((cardId) => `/cards/${cardId}`))
  await Promise.all(
    cardIds.map((cardId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.card(cardId) })
    )
  )
}

// `/decklists/{deckId}` is the deck's latest version, so deck ids count as decklist ids too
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
    queryClient.invalidateQueries({ queryKey: ResourceQueries.allUserDecks }),
    ...deckIds.map((deckId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.deck(deckId) })
    ),
    ...allDecklistIds.map((decklistId) =>
      queryClient.invalidateQueries({ queryKey: ResourceQueries.decklist(decklistId) })
    ),
  ])
}
