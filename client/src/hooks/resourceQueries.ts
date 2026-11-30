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
  auth0Config: ['auth0-config'] as const,
  betaUrl: ['beta-url'] as const,
}
