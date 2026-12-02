import { db } from './transaction'
import { Clearable, Ruling } from '@5rdb/api'

export const TABLE = 'rulings'

export async function getAllRulings(): Promise<Ruling[]> {
  return db()(TABLE).select()
}

export async function getAllRulingsForCard(cardId: string): Promise<Ruling[]> {
  return db()(TABLE).where('card_id', cardId)
}

export async function getRuling(rulingId: number): Promise<Ruling | undefined> {
  return db()(TABLE).where('id', rulingId).first()
}

export async function insertOrUpdateRulingWithExistingId(
  ruling: Clearable<Ruling>
): Promise<Ruling> {
  const [row] = await db()(TABLE)
    .insert({ ...ruling })
    .onConflict('id')
    .merge()
    .returning('*')
  return row
}

export async function insertNewRuling(ruling: Omit<Clearable<Ruling>, 'id'>): Promise<Ruling> {
  // TODO: Ugly, but Auto increment doesn't seem to work
  const result = await db()(TABLE).max('id', { as: 'max' }).first()
  const firstNewId = (result?.max ?? 0) + 1
  return db()(TABLE)
    .insert({ ...ruling, id: firstNewId }, '*')
    .then(([row]) => row)
}

export async function deleteRuling(rulingId: number): Promise<void> {
  await db()(TABLE).where('id', rulingId).delete()
}
