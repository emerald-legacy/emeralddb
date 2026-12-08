import { CardWithVersions } from '@5rdb/api'
import { getAllCardsWithVersions } from './cardsWithVersions'

export async function handler(): Promise<CardWithVersions[]> {
  const cards = await getAllCardsWithVersions()
  return cards
    .map((card) => ({ ...card, text: card.text && card.text.replace(/<br\/>/g, '\n') }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
