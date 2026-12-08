import { cardDataChanged } from './cardDataChanges'
import { db } from './transaction'
import { Card, CardInput, CardType } from '@5rdb/api'

export const TABLE = 'cards'

export async function getAllCards(): Promise<Card[]> {
  return db()(TABLE).select()
}

export async function getCard(cardId: string): Promise<Card | undefined> {
  return db()(TABLE).where('id', cardId).first()
}

export async function getCards(cardIds: string[]): Promise<Card[]> {
  return db()(TABLE).whereIn('id', cardIds)
}

export async function getCardsOfTypes(
  cardIds: string[],
  types: CardType[]
): Promise<Pick<Card, 'id' | 'name' | 'type'>[]> {
  return db()(TABLE)
    .select('id', 'name', 'type')
    .whereIn('id', [...new Set(cardIds)])
    .whereIn('type', types)
}

export async function deleteCard(cardId: string): Promise<void> {
  await db()(TABLE).where('id', cardId).delete()
  cardDataChanged()
}

export async function insertOrUpdateCard(card: CardInput): Promise<Card> {
  const [row] = await db()(TABLE)
    .insert({ ...card })
    .onConflict('id')
    .merge()
    .returning('*')
  cardDataChanged()
  return row
}

export async function updateCard(card: CardInput): Promise<Card | undefined> {
  const result = await db()(TABLE)
    .where('id', card.id)
    .update({ ...card })
    .returning('*')
  cardDataChanged()
  return result[0]
}
