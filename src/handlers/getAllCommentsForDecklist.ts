import { getAllCommentsForDecklist, getDecklist } from '../gateways/storage'
import { Request } from 'express'
import { DecklistCommentWithUser } from '@5rdb/api'
import { withUsernames } from '../utils/withUsernames'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request): Promise<DecklistCommentWithUser[]> {
  // An unknown decklist is a 404, not an empty list
  if (!(await getDecklist(req.params.decklistId))) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  const decklistComments = await getAllCommentsForDecklist(req.params.decklistId)
  return withUsernames(decklistComments, 'author_id')
}
