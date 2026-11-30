import { getDecklist, publishDecklist } from '../gateways/storage/index'
import { Request } from 'express'
import { Decklist, Decklists$publish } from '@5rdb/api'
import { validateDeck } from './validators/deckValidator'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export async function handler(
  req: Request<Decklists$publish['request']['params']>
): Promise<Decklist> {
  const decklist = await getDecklist(req.params.decklistId)
  if (!decklist) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  const user = await requireCurrentUser(req)
  if (decklist.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can publish a decklist')
  }
  const { valid } = await validateDeck(decklist.cards, decklist.format)
  if (!valid) {
    throw new HttpError(400, 'Deck has validation errors')
  }
  console.log(`Publish decklist ${decklist.id} for user ${user.public_id}!`)
  const published = await publishDecklist(req.params.decklistId)
  if (!published) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  return published
}
