import { getDeck, insertDecklistOnce } from '../gateways/storage/index'
import Joi from 'joi'
import { validate as isUuid } from 'uuid'
import { ValidatedRequest } from '../middlewares/validator'
import { Decklist, Decklists$create } from '@5rdb/api'
import { resolveCardPackIds } from './resolveCardPackIds'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'
import { deckClans } from './validators/deckValidator'

// The longest published description is 16 KB; the 100 KB body limit would reject longer
// ones without saying why
const MAX_DESCRIPTION_LENGTH = 50_000

export const schema = {
  body: Joi.object<Decklists$create['request']['body']>({
    deck_id: Joi.string().required(),
    format: Joi.string().required(),
    name: Joi.string().required(),
    description: Joi.string().max(MAX_DESCRIPTION_LENGTH).allow('', null),
    version_number: Joi.string().required(),
    cards: Joi.object().pattern(Joi.string(), Joi.number().integer().min(1).max(3)).required(),
    card_pack_ids: Joi.object().pattern(Joi.string(), Joi.string()),
  }),
}

// Idempotent with the client's id: a retry or a second click adds no second version
export async function handler(
  req: ValidatedRequest<typeof schema, Decklists$create['request']['params']>
): Promise<Decklist> {
  const id = req.params.decklistId
  if (!isUuid(id)) {
    throw new HttpError(400, 'The decklist id must be a UUID')
  }
  const user = await requireCurrentUser(req)
  const decklist = req.body
  const deck = await getDeck(decklist.deck_id)
  if (!deck) {
    throw new HttpError(404, 'The deck does not exist')
  }
  if (deck.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can add versions to a deck')
  }
  console.log('Create decklist for user ' + user.public_id)

  let cardPackIds = decklist.card_pack_ids
  if (!cardPackIds) {
    cardPackIds = await resolveCardPackIds(Object.keys(decklist.cards), decklist.format)
  }

  const clans = await deckClans(decklist.cards, decklist.format)
  const saved = await insertDecklistOnce({
    ...decklist,
    ...clans,
    id,
    card_pack_ids: cardPackIds,
    owner_id: user.public_id,
  })
  if (!saved.inserted && saved.decklist.deck_id !== decklist.deck_id) {
    throw new HttpError(409, 'A version with this id belongs to another deck')
  }
  return saved.decklist
}
