import { editComment, getComment } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { DecklistComment, DecklistComments$update } from '@5rdb/api'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { MAX_COMMENT_LENGTH } from './createDecklistComment'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<DecklistComments$update['request']['body']>({
    comment: Joi.string().max(MAX_COMMENT_LENGTH).required(),
  }),
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<DecklistComment> {
  const user = await requireCurrentUser(req)
  const comment = await getComment(req.params.id)
  if (!comment) {
    throw new HttpError(404, 'The comment does not exist')
  }
  if (comment.author_id !== user.public_id) {
    throw new HttpError(403, 'Only the author can edit a comment')
  }
  const edited = await editComment(req.params.id, req.body.comment)
  // Deleted in the meantime
  if (!edited) {
    throw new HttpError(404, 'The comment does not exist')
  }
  return edited
}
