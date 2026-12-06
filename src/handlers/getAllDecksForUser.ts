import { getDecksForOwner } from '../gateways/storage/index'
import { Request } from 'express'
import { Decks$findForUser, DeckWithVersions, UserDeck } from '@5rdb/api'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { addDecklistsToDeck } from './getDeck'
import { validateDeck } from './validators/deckValidator'

async function withLatestValidation(deck: DeckWithVersions): Promise<UserDeck> {
  const latest = deck.versions.reduce<DeckWithVersions['versions'][number] | undefined>(
    (newest, version) => (!newest || version.created_at > newest.created_at ? version : newest),
    undefined
  )
  if (!latest) {
    return { ...deck, latest_validation: null }
  }
  const { valid, errors } = await validateDeck(latest.cards, latest.format)
  return { ...deck, latest_validation: { valid, errors } }
}

export async function handler(req: Request): Promise<Decks$findForUser['response']> {
  const decks = await getDecksForOwner((await requireCurrentUser(req)).public_id)
  return await Promise.all(
    decks.map(async (deck) => await withLatestValidation(await addDecklistsToDeck(deck)))
  )
}
