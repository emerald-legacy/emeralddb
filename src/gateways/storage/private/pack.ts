import { db } from './transaction'
import { Pack, PackInput } from '@5rdb/api'

export const TABLE = 'packs'

const PACK_COLS = [
  'packs.id',
  'packs.name',
  'packs.position',
  'packs.released_at',
  'packs.publisher_id',
  'packs.cycle_id',
  'packs.rotated',
] as const

// Knex can't type a raw column, so select<Pack[]> declares the row
const packSize = () => db().raw('COALESCE(SUM(cards_in_packs.quantity), 0)::int AS size')

export async function getAllPacks(): Promise<Pack[]> {
  return db()(TABLE)
    .select<Pack[]>(...PACK_COLS, packSize())
    .leftJoin('cards_in_packs', 'cards_in_packs.pack_id', 'packs.id')
    .groupBy('packs.id')
}

export async function getPack(packId: string): Promise<Pack | undefined> {
  return db()(TABLE)
    .select<Pack[]>(...PACK_COLS, packSize())
    .leftJoin('cards_in_packs', 'cards_in_packs.pack_id', 'packs.id')
    .where('packs.id', packId)
    .groupBy('packs.id')
    .first()
}

// size isn't a column, but callers often pass a Pack from the API
export async function insertOrUpdatePack(
  pack: PackInput & { size?: number }
): Promise<Omit<Pack, 'size'>> {
  const { size: _size, ...packWithoutSize } = pack
  const [row] = await db()(TABLE)
    .insert({ ...packWithoutSize })
    .onConflict('id')
    .merge()
    .returning('*')
  return row
}
