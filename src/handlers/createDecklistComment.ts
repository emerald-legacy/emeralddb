import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { DecklistComment, DecklistComments$create } from '@5rdb/api'
import { getComment, getDecklist, insertComment } from '../gateways/storage'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

// The longest comment so far has 707 characters
export const MAX_COMMENT_LENGTH = 10_000

export const schema = {
  body: Joi.object<DecklistComments$create['request']['body']>({
    comment: Joi.string().max(MAX_COMMENT_LENGTH).required(),
    parent_comment_id: Joi.string(),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, DecklistComments$create['request']['params']>
): Promise<DecklistComment> {
  const user = await requireCurrentUser(req)
  const { comment, parent_comment_id } = req.body
  const decklist_id = req.params.decklistId
  // decklist_comments has no foreign keys, so the database accepts any id
  if (!(await getDecklist(decklist_id))) {
    throw new HttpError(404, 'The decklist does not exist')
  }
  if (parent_comment_id) {
    const parent = await getComment(parent_comment_id)
    if (parent?.decklist_id !== decklist_id) {
      throw new HttpError(400, 'The comment to reply to is not a comment on this decklist')
    }
  }
  return insertComment({
    comment,
    decklist_id,
    parent_comment_id: parent_comment_id ?? null,
    author_id: user.public_id,
  })
}
