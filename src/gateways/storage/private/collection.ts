import type { OwnedPack, UserCollectionRow } from '../../../typings/knexTables'
import { db } from './transaction'

export async function getCollectionState(userId: string): Promise<UserCollectionRow | undefined> {
  return db()('user_collections').where('user_id', userId).first()
}

export async function getOwnedPacks(userId: string): Promise<OwnedPack[]> {
  return db()('user_packs').select('pack_id', 'quantity').where('user_id', userId)
}

export async function replaceOwnedPacks(userId: string, packs: OwnedPack[]): Promise<void> {
  await db()('user_packs').where('user_id', userId).delete()
  if (packs.length > 0) {
    await db()('user_packs').insert(packs.map((pack) => ({ ...pack, user_id: userId })))
  }
}

export async function markCollectionSaved(userId: string, savedAt: Date): Promise<void> {
  await db()('user_collections')
    .insert({ user_id: userId, updated_at: savedAt.toISOString() })
    .onConflict('user_id')
    .merge(['updated_at'])
}

// One statement, so two requests at once can't drop each other's ids
export async function acknowledgePacks(userId: string, packIds: string[]): Promise<void> {
  await db().raw(
    `INSERT INTO user_collections (user_id, acknowledged_pack_ids) VALUES (?, ?::varchar(255)[])
     ON CONFLICT (user_id) DO UPDATE SET acknowledged_pack_ids = ARRAY(
       SELECT DISTINCT unnest(user_collections.acknowledged_pack_ids || excluded.acknowledged_pack_ids)
       ORDER BY 1
     )`,
    [userId, packIds]
  )
}
