import { getDeck, getAllDecklistsForDeck, getDecklist } from '../gateways/storage/index'
import { Request } from 'express'
import { Deck, Decks$find, DeckWithVersions } from '@5rdb/api'
import { addExtraInfoToDecklists } from './getDecklist'
import { HttpError } from '../utils/HttpError'

export async function addDecklistsToDeck(deck: Deck): Promise<DeckWithVersions> {
  const decklists = await getAllDecklistsForDeck(deck.id)
  const forkedFrom = await getDecklist(deck.forked_from || '')
  return {
    ...deck,
    versions: await addExtraInfoToDecklists(decklists),
    forkedFrom: forkedFrom,
  }
}

export async function handler(
  req: Request<Decks$find['request']['params']>
): Promise<DeckWithVersions> {
  const deck = await getDeck(req.params.deckId)
  if (!deck) {
    throw new HttpError(404, 'The deck does not exist')
  }
  return await addDecklistsToDeck(deck)
}
