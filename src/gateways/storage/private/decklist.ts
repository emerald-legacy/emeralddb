import { db, inTransaction } from './transaction'
import { Clearable, Decklist } from '@5rdb/api'
import { v4 as uuid } from 'uuid'
import { TABLE as COMMENTS_TABLE } from './decklist_comment'

export const TABLE = 'decklists'

export async function getDecklist(decklistId: string): Promise<Decklist | undefined> {
  return db()(TABLE).where('id', decklistId).first()
}

export async function getAllDecklistsForDeck(deckId: string): Promise<Decklist[]> {
  return db()(TABLE).where('deck_id', deckId)
}

// A JSONPath key in quotes, so card ids with any characters can't break the path
function jsonKey(key: string): string {
  return `$."${key.replace(/["\\]/g, '\\$&')}"`
}

export type PublishedDecklistSummary = Pick<
  Decklist,
  | 'id'
  | 'name'
  | 'version_number'
  | 'format'
  | 'primary_clan'
  | 'secondary_clan'
  | 'published_date'
  | 'owner_id'
  | 'cards'
>

// With cardIds, only the decklists with at least one copy of each
export async function getPublishedDecklistSummaries(
  cardIds: string[] = []
): Promise<PublishedDecklistSummary[]> {
  const query = db()(TABLE)
    .select<PublishedDecklistSummary[]>(
      'id',
      'name',
      'version_number',
      'format',
      'primary_clan',
      'secondary_clan',
      'published_date',
      'owner_id',
      'cards'
    )
    .whereNotNull('published_date')
  for (const cardId of cardIds) {
    query.whereJsonPath('cards', jsonKey(cardId), '>=', 1)
  }
  return query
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
  decklist: Omit<Clearable<Decklist>, 'id' | 'created_at'>
): Promise<Decklist> {
  const id = uuid()
  return db()(TABLE)
    .insert({ ...decklist, id: id, created_at: new Date().toISOString() }, '*')
    .then(([row]) => row)
}

// onConflict instead of a check first: two requests may insert the same id at once
export async function insertDecklistOnce(
  decklist: Omit<Clearable<Decklist>, 'created_at'>
): Promise<{ decklist: Decklist; inserted: boolean }> {
  const [inserted] = await db()(TABLE)
    .insert({ ...decklist, created_at: new Date().toISOString() }, '*')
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
  const result = await db()(TABLE)
    .where('id', decklistId)
    .update({ published_date: new Date().toISOString() })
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
