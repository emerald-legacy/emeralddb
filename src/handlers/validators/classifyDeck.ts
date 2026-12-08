import { CardWithVersions } from '@5rdb/api'

export type CardWithQuantity = CardWithVersions & {
  quantity: number
}

export interface ClassifiedDeck {
  strongholds: CardWithQuantity[]
  roles: CardWithQuantity[]
  provinces: CardWithQuantity[]
  dynastyCards: CardWithQuantity[]
  conflictCards: CardWithQuantity[]
  allCards: CardWithQuantity[]
}

// Unknown card ids are left out
export function classifyDeck(
  cards: Record<string, number>,
  allCards: readonly CardWithVersions[]
): ClassifiedDeck {
  const cardsById = new Map(allCards.map((card) => [card.id, card]))
  const deck: ClassifiedDeck = {
    strongholds: [],
    roles: [],
    provinces: [],
    dynastyCards: [],
    conflictCards: [],
    allCards: [],
  }
  for (const [cardId, quantity] of Object.entries(cards)) {
    const card = cardsById.get(cardId)
    if (!card) {
      continue
    }
    const cardWithQuantity: CardWithQuantity = { ...card, quantity }
    deck.allCards.push(cardWithQuantity)
    if (card.type === 'stronghold') {
      deck.strongholds.push(cardWithQuantity)
    }
    if (card.type === 'province') {
      deck.provinces.push(cardWithQuantity)
    }
    if (card.type === 'role') {
      deck.roles.push(cardWithQuantity)
    }
    if (card.side === 'conflict') {
      deck.conflictCards.push(cardWithQuantity)
    }
    if (card.side === 'dynasty') {
      deck.dynastyCards.push(cardWithQuantity)
    }
  }
  return deck
}

export function countCopies(cards: CardWithQuantity[]): number {
  return cards.reduce((sum, card) => sum + card.quantity, 0)
}
