import { cardDataChanged } from './cardDataChanges'
import { db } from './transaction'
import { Format, FormatInput } from '@5rdb/api'

export const TABLE = 'formats'

export async function getAllFormats(): Promise<Format[]> {
  return db()(TABLE).select()
}

export async function insertOrUpdateFormat(format: FormatInput): Promise<Format> {
  const [row] = await db()(TABLE)
    .insert({ ...format })
    .onConflict('id')
    .merge()
    .returning('*')
  cardDataChanged()
  return row
}

export async function deleteFormat(formatId: string): Promise<void> {
  await db()(TABLE).where('id', formatId).delete()
  cardDataChanged()
}
