import { db } from './transaction'
import { Trait } from '@5rdb/api'

export const TABLE = 'traits'

export async function getAllTraits(): Promise<Trait[]> {
  return db()(TABLE).select()
}

export async function getTrait(traitId: string): Promise<Trait | undefined> {
  return db()(TABLE).where('id', traitId).first()
}

export async function getTraits(traitIds: string[]): Promise<Trait[]> {
  return db()(TABLE).whereIn('id', traitIds)
}

export async function insertOrUpdateTrait(trait: Trait): Promise<Trait> {
  const [row] = await db()(TABLE)
    .insert({ ...trait })
    .onConflict('id')
    .merge()
    .returning('*')
  return row
}

export async function deleteTrait(traitId: string): Promise<void> {
  await db()(TABLE).where('id', traitId).delete()
}
