import { insertDeckOnce, getDecklist, insertDecklist } from '../gateways/storage'
import Joi from 'joi'
import { validate as isUuid } from 'uuid'
import { ValidatedRequest } from '../middlewares/validator'
import { Deck, Decks$create } from '@5rdb/api'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<Decks$create['request']['body']>({
    forkedFrom: Joi.string().optional(),
  }),
}

// Idempotent with the client's id: a retry doesn't fork the version twice
export async function handler(
  req: ValidatedRequest<typeof schema, Decks$create['request']['params']>
): Promise<Deck> {
  const id = req.params.deckId
  if (!isUuid(id)) {
    throw new HttpError(400, 'The deck id must be a UUID')
  }
  const user = await requireCurrentUser(req)
  const forkedFrom = req.body?.forkedFrom
  const saved = await insertDeckOnce({
    id,
    owner_id: user.public_id,
    forked_from: forkedFrom ?? null,
  })
  if (!saved.inserted) {
    if (saved.deck.owner_id !== user.public_id) {
      throw new HttpError(409, 'A deck with this id exists already')
    }
    return saved.deck
  }
  console.log('Created deck for user ' + user.public_id)

  if (forkedFrom) {
    const decklist = await getDecklist(forkedFrom)
    if (decklist) {
      await insertDecklist({
        deck_id: saved.deck.id,
        format: decklist.format,
        name: 'Copy of ' + decklist.name,
        primary_clan: decklist.primary_clan,
        secondary_clan: decklist.secondary_clan,
        description: decklist.description && `Original description: ${decklist.description}`,
        version_number: '0.1',
        cards: decklist.cards,
        owner_id: user.public_id,
      })
    }
  }
  return saved.deck
}
