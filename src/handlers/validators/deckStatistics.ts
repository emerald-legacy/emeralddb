import { Format } from '@5rdb/api'
import { isInCardPool, roleElements } from './cardLegality'
import { CardWithQuantity, ClassifiedDeck, countCopies } from './classifyDeck'

export interface Limits {
  size: number
  minimum: number
  maximum: number
}

export interface DeckStatistics {
  formatId: string
  primaryClan: string
  secondaryClan: string
  roleElements: string[]
  isSeeker: boolean
  influence: { used: number; maximum: number }
  dynastyDeck: Limits
  conflictDeck: Limits
  rallyCards: number
  bannedCards: CardWithQuantity[]
  restrictedCards: CardWithQuantity[]
  rotatedCards: CardWithQuantity[]
}

const INFLUENCE_MODIFIERS: Record<string, number> = { 'yatakabune-port': 4 }

// Skirmish decks have no stronghold, so their clan comes from the dynasty cards
export function deriveClans(
  formatId: string,
  deck: Pick<ClassifiedDeck, 'strongholds' | 'dynastyCards' | 'conflictCards'>
): { primaryClan: string; secondaryClan: string } {
  const stronghold = deck.strongholds[0]
  let primaryClan = ''
  if (formatId !== 'skirmish') {
    primaryClan = stronghold?.faction && stronghold.faction !== 'neutral' ? stronghold.faction : ''
  }
  if (primaryClan === '') {
    primaryClan = deck.dynastyCards.filter((c) => c.faction !== 'neutral')[0]?.faction || ''
  }
  const secondaryClan =
    deck.conflictCards.find((c) => c.faction !== primaryClan && c.faction !== 'neutral')?.faction ||
    ''
  return { primaryClan, secondaryClan }
}

function maximumInfluence(deck: ClassifiedDeck, formatId: string): number {
  const stronghold = deck.strongholds[0]
  const role = deck.roles[0]
  const base = formatId === 'skirmish' ? 6 : (stronghold?.influence_pool ?? 0)
  const fromRole = role?.id.includes('support') ? 8 : role?.id.includes('keeper') ? 3 : 0
  const fromCards = deck.allCards.reduce(
    (sum, card) => sum + (INFLUENCE_MODIFIERS[card.id] ?? 0) * card.quantity,
    0
  )
  return base + fromRole + fromCards
}

export function deckStatistics(deck: ClassifiedDeck, format: Format): DeckStatistics {
  const formatId = format.id
  const role = deck.roles[0]
  const { primaryClan, secondaryClan } = deriveClans(formatId, deck)
  const rallyCards = countCopies(deck.dynastyCards.filter((c) => c.text?.includes('Rally.')))
  const usedInfluence = deck.conflictCards
    .filter((c) => c.faction !== primaryClan)
    .reduce((sum, c) => sum + (c.influence_cost || 0) * c.quantity, 0)

  const deckMaximum = formatId === 'skirmish' ? 35 : formatId === 'obsidian' ? 45 + rallyCards : 45
  const deckMinimum = formatId === 'skirmish' ? 30 : 40
  const dynastyDeckMinimum =
    formatId === 'emerald' || formatId === 'obsidian' ? deckMinimum + rallyCards : deckMinimum

  return {
    formatId,
    primaryClan,
    secondaryClan,
    roleElements: roleElements(role),
    isSeeker: role?.traits?.some((trait) => trait === 'seeker') || false,
    influence: { used: usedInfluence, maximum: maximumInfluence(deck, formatId) },
    dynastyDeck: {
      size: countCopies(deck.dynastyCards),
      minimum: dynastyDeckMinimum,
      maximum: deckMaximum,
    },
    conflictDeck: {
      size: countCopies(deck.conflictCards),
      minimum: deckMinimum,
      maximum: deckMaximum,
    },
    rallyCards,
    bannedCards: deck.allCards.filter((c) => c.banned_in?.includes(formatId)),
    restrictedCards: deck.allCards.filter((c) => c.restricted_in?.includes(formatId)),
    rotatedCards: deck.allCards.filter((c) => !isInCardPool(c, format)),
  }
}
