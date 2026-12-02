import { db } from './transaction'
import { Clearable, DecklistComment } from '@5rdb/api'
import { v4 as uuid } from 'uuid'

export const TABLE = 'decklist_comments'

export async function getAllCommentsForDecklist(decklistId: string): Promise<DecklistComment[]> {
  return db()(TABLE).where('decklist_id', decklistId)
}

export async function insertComment(
  comment: Omit<Clearable<DecklistComment>, 'id' | 'created_at' | 'edited_at'>
): Promise<DecklistComment> {
  const id = uuid()
  return db()(TABLE)
    .insert({ ...comment, id: id, created_at: new Date().toISOString() }, '*')
    .then(([row]) => row)
}

export async function getComment(commentId: string): Promise<DecklistComment | undefined> {
  return db()(TABLE).where('id', commentId).first()
}

export async function editComment(
  commentId: string,
  newText: string
): Promise<DecklistComment | undefined> {
  const result = await db()(TABLE)
    .where('id', commentId)
    .update({ comment: newText, edited_at: new Date().toISOString() })
    .returning('*')
  return result[0]
}

export async function deleteComment(commentId: string): Promise<void> {
  const childComments = await db()(TABLE).where('parent_comment_id', commentId)
  for (const comment of childComments) {
    await deleteComment(comment.id)
  }
  await db()(TABLE).where('id', commentId).delete()
}
