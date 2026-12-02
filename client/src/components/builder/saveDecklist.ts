import type { Decklists$create } from '@5rdb/api'
import { ApiError } from '../../apiError'

export type DecklistToSave = Omit<Decklists$create['request']['body'], 'deck_id'>

export interface DeckApi {
  createDeck(deckId: string): Promise<{ id: string }>
  deleteDeck(deckId: string): Promise<unknown>
  createDecklist(decklistId: string, body: Decklists$create['request']['body']): Promise<unknown>
}

// The server saves each id once: resending the same ids returns what was saved first
export interface SaveAttempt {
  content: string
  deckId: string
  decklistId: string
}

// A successful save raises the version number, so the next save's content and ids differ
export function attemptFor(
  previous: SaveAttempt | undefined,
  content: string,
  newId: () => string = () => crypto.randomUUID()
): SaveAttempt {
  if (previous?.content === content) {
    return previous
  }
  return { content, deckId: newId(), decklistId: newId() }
}

// If the server refuses a new deck's first version, the deck is deleted, or it would stay
// empty in "My Decks". Not after a network failure: the version may have been saved, and a
// retry with the same ids completes the deck.
export async function saveDecklist(
  api: DeckApi,
  decklist: DecklistToSave,
  attempt: SaveAttempt,
  existingDeckId?: string
): Promise<string> {
  if (existingDeckId) {
    await api.createDecklist(attempt.decklistId, { ...decklist, deck_id: existingDeckId })
    return existingDeckId
  }
  const { id: deckId } = await api.createDeck(attempt.deckId)
  try {
    await api.createDecklist(attempt.decklistId, { ...decklist, deck_id: deckId })
  } catch (error) {
    if (error instanceof ApiError && error.status > 0) {
      await api.deleteDeck(deckId).catch((deleteError: unknown) => {
        console.warn(`Could not delete the empty deck ${deckId}`, deleteError)
      })
    }
    throw error
  }
  return deckId
}
