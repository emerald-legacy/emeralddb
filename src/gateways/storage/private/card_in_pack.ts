import { cardDataChanged } from './cardDataChanges'
import { db } from './transaction'
import { CardInPack, Clearable } from '@5rdb/api'

export const TABLE = 'cards_in_packs'

export async function getAllCardsInPacks(): Promise<CardInPack[]> {
  return db()(TABLE).select()
}

export async function getCardsInPacks(packIds: string[]): Promise<CardInPack[]> {
  return db()(TABLE).whereIn('pack_id', packIds)
}

export async function getAllCardVersions(cardId: string): Promise<CardInPack[]> {
  return db()(TABLE).where('card_id', cardId)
}

export async function getAllCardsInPack(packId: string): Promise<CardInPack[]> {
  return db()(TABLE).where('pack_id', packId)
}

export async function deleteCardInPack(cardId: string, packId: string): Promise<void> {
  await db()(TABLE).where({ card_id: cardId, pack_id: packId }).delete()
  cardDataChanged()
}

export async function insertOrUpdateCardInPack(
  cardInPack: Clearable<CardInPack>
): Promise<CardInPack> {
  const result = await db()(TABLE)
    .insert(cardInPack)
    .onConflict(['card_id', 'pack_id'])
    .merge(['flavor', 'illustrator', 'image_url', 'position', 'quantity', 'rotated'])
    .returning('*')
  cardDataChanged()
  return result[0]
}
