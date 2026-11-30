import { db, inTransaction } from './transaction'
import { Decklist } from '@5rdb/api'
import { v4 as uuid } from 'uuid'
import { TABLE as COMMENTS_TABLE } from './decklist_comment'

export const TABLE = 'decklists'

export async function getDecklist(decklistId: string): Promise<Decklist | undefined> {
  return db()(TABLE).where('id', decklistId).first()
}

export async function getAllDecklistsForDeck(deckId: string): Promise<Decklist[]> {
  return db()(TABLE).where('deck_id', deckId)
}

export async function getAllPublishedDecklists(): Promise<Decklist[]> {
  return db()(TABLE).whereNotNull('published_date')
}

export async function getAllDecklists(): Promise<Decklist[]> {
  return db()(TABLE).select()
}

export async function updateCardsInDecklist(
  decklistId: string,
  cards: Record<string, number>,
  cardPackIds?: Record<string, string>
): Promise<Decklist | undefined> {
  const updateData: Record<string, unknown> = { cards }
  if (cardPackIds !== undefined) {
    updateData.card_pack_ids = cardPackIds
  }
  const result = await db()(TABLE).where('id', decklistId).update(updateData, '*')
  return result[0]
}

export async function insertDecklist(
  decklist: Omit<Decklist, 'id' | 'created_at'>
): Promise<Decklist> {
  const id = uuid()
  return db()(TABLE)
    .insert({ ...decklist, id: id, created_at: new Date() }, '*')
    .then(([row]) => row)
}

/**
 * Inserts the decklist unless one with its id exists already, also when two requests
 * insert the same id at once. Returns the decklist with that id and whether this call
 * inserted it.
 */
export async function insertDecklistOnce(
  decklist: Omit<Decklist, 'created_at'>
): Promise<{ decklist: Decklist; inserted: boolean }> {
  const [inserted] = await db()(TABLE)
    .insert({ ...decklist, created_at: new Date() }, '*')
    .onConflict('id')
    .ignore()
  if (inserted) {
    return { decklist: inserted, inserted: true }
  }
  const existing = await getDecklist(decklist.id)
  if (!existing) {
    throw new Error(`Decklist ${decklist.id} was deleted while it was saved again`)
  }
  return { decklist: existing, inserted: false }
}

export async function publishDecklist(decklistId: string): Promise<Decklist | undefined> {
  const publishedDate = new Date()
  const result = await db()(TABLE)
    .where('id', decklistId)
    .update({ published_date: publishedDate })
    .returning('*')
  return result[0]
}

export async function unpublishDecklist(decklistId: string): Promise<Decklist | undefined> {
  const result = await db()(TABLE)
    .where('id', decklistId)
    .update({ published_date: null })
    .returning('*')
  return result[0]
}

// With its comments: decklist_comments has no foreign key that would delete them
export async function deleteDecklist(decklistId: string): Promise<void> {
  await inTransaction(async () => {
    await db()(COMMENTS_TABLE).where('decklist_id', decklistId).delete()
    await db()(TABLE).where('id', decklistId).delete()
  })
}
