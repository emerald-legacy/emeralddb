import { db } from './transaction'
import { Cycle, CycleInput } from '@5rdb/api'

export const TABLE = 'cycles'

export async function getAllCycles(): Promise<Cycle[]> {
  return db()(TABLE).select()
}

export async function getCycle(cycleId: string): Promise<Cycle | undefined> {
  return db()(TABLE).where('id', cycleId).first()
}

export async function insertOrUpdateCycle(
  cycle: CycleInput & { rotated?: boolean }
): Promise<Cycle> {
  const [row] = await db()(TABLE)
    .insert({ ...cycle })
    .onConflict('id')
    .merge()
    .returning('*')
  return row
}
