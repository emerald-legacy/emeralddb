import { CardWithVersions } from '@5rdb/api'
import { getAllCards, getAllCardsInPacks } from '../gateways/storage/index'

export async function getAllCardsWithVersions(): Promise<CardWithVersions[]> {
  const [cards, cardsInPacks] = await Promise.all([getAllCards(), getAllCardsInPacks()])
  const versionsByCard = new Map<string, CardWithVersions['versions']>()
  for (const cardInPack of cardsInPacks) {
    const versions = versionsByCard.get(cardInPack.card_id) ?? []
    versions.push(cardInPack)
    versionsByCard.set(cardInPack.card_id, versions)
  }
  return cards.map((card) => ({ ...card, versions: versionsByCard.get(card.id) ?? [] }))
}
