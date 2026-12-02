import { CardWithVersions, Format } from '@5rdb/api'
import { getAllCards, getAllCardsInPacks, getAllFormats } from '../../gateways/storage/index'

export interface ValidationData {
  readonly cards: readonly CardWithVersions[]
  readonly formats: readonly Format[]
}

// Writes clear only this process's copy (middlewares/clearValidationData.ts); the maximum
// age bounds how long other processes validate against old data
export const FIVE_MINUTES = 5 * 60 * 1000

let cached: { data: Promise<ValidationData>; expiresAt: number } | undefined

async function load(): Promise<ValidationData> {
  const [cards, cardsInPacks, formats] = await Promise.all([
    getAllCards(),
    getAllCardsInPacks(),
    getAllFormats(),
  ])
  const printingsByCard = new Map<string, CardWithVersions['versions']>()
  for (const cardInPack of cardsInPacks) {
    const printings = printingsByCard.get(cardInPack.card_id) ?? []
    printings.push(cardInPack)
    printingsByCard.set(cardInPack.card_id, printings)
  }
  return {
    cards: cards.map((card) => ({ ...card, versions: printingsByCard.get(card.id) ?? [] })),
    formats,
  }
}

export function getValidationData(): Promise<ValidationData> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data
  }
  const data = load()
  cached = { data, expiresAt: Date.now() + FIVE_MINUTES }
  // A failed load must not be cached
  data.catch(() => {
    if (cached?.data === data) {
      cached = undefined
    }
  })
  return data
}

export function clearValidationData(): void {
  cached = undefined
}
