import { getDecklist, unpublishDecklist } from '../gateways/storage/index'
import { Request } from 'express'
import { Decklist, Decklists$unpublish } from '@5rdb/api'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export async function handler(
  req: Request<Decklists$unpublish['request']['params']>
): Promise<Decklist> {
  const decklist = await getDecklist(req.params.decklistId)
  if (!decklist) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  const user = await requireCurrentUser(req)
  if (decklist.owner_id !== user.public_id) {
    throw new HttpError(403, 'Only the owner can unpublish a decklist')
  }
  console.log(`Unpublish decklist ${decklist.id} for user ${user.public_id}!`)
  const unpublished = await unpublishDecklist(req.params.decklistId)
  // Deleted in the meantime
  if (!unpublished) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  return unpublished
}
