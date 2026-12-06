import { getComment, deleteComment } from '../gateways/storage'
import { Request, Response } from 'express'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<{ id: string }>, res: Response): Promise<void> {
  const commentId = req.params.id
  const user = await requireCurrentUser(req)
  const comment = await getComment(commentId)
  if (!comment) {
    throw new HttpError(404, 'The comment does not exist')
  }
  if (comment.author_id !== user.public_id) {
    throw new HttpError(403, 'Only the author can delete a comment')
  }
  await deleteComment(commentId)
  res.status(200).send()
}
