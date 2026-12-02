import { getDeck, insertDecklistOnce } from '../gateways/storage/index'
import Joi from 'joi'
import { v4 as uuid } from 'uuid'
import { ValidatedRequest } from '../middlewares/validator'
import { Decklist, Decklists$create } from '@5rdb/api'
import { resolveCardPackIds } from './resolveCardPackIds'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'
import { deckClans } from './validators/deckValidator'

// The longest published description is 16 KB; the body limit (100 KB) would stop far longer
// ones too, but without saying why
const MAX_DESCRIPTION_LENGTH = 50_000

export const schema = {
  body: Joi.object<Decklists$create['request']['body']>({
    id: Joi.string().uuid(),
    deck_id: Joi.string().required(),
    format: Joi.string().required(),
    name: Joi.string().required(),
    description: Joi.string().max(MAX_DESCRIPTION_LENGTH).allow('', null),
    version_number: Joi.string().required(),
    cards: Joi.object().pattern(Joi.string(), Joi.number().integer().min(1).max(3)).required(),
    card_pack_ids: Joi.object().pattern(Joi.string(), Joi.string()),
  })
    // Older clients still send the clans, which the server derives from the cards: accepted
    // and removed here, so they never reach the handler
    .pattern(/^(primary|secondary)_clan$/, Joi.string().allow('', null).strip()),
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<Decklist> {
  const user = await requireCurrentUser(req)
  // A new version can only be added to one's own deck
  const deck = await getDeck(req.body.deck_id)
  if (!deck) {
    throw new HttpError(404, 'The deck does not exist')
  }
  if (deck.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can add versions to a deck')
  }
  console.log('Create decklist for user ' + user.public_id)

  let cardPackIds = req.body.card_pack_ids
  if (!cardPackIds) {
    cardPackIds = await resolveCardPackIds(Object.keys(req.body.cards), req.body.format)
  }

  // Saving is idempotent with an id from the client: a retry or a second click returns the
  // version that was saved first instead of adding another one
  const { id = uuid(), ...decklist } = req.body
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
