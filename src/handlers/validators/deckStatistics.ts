import { Format } from '@5rdb/api'
import { allowsCardType, isInCardPool, roleElements } from './cardLegality'
import { CardWithQuantity, ClassifiedDeck, countCopies } from './classifyDeck'

export interface Limits {
  size: number
  minimum: number
  maximum: number
}

export interface DeckStatistics {
  format: Format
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

// Without a stronghold in the format, the clan comes from the dynasty cards
export function deriveClans(
  format: Pick<Format, 'card_types'>,
  deck: Pick<ClassifiedDeck, 'strongholds' | 'dynastyCards' | 'conflictCards'>
): { primaryClan: string; secondaryClan: string } {
  const stronghold = deck.strongholds[0]
  let primaryClan = ''
  if (allowsCardType(format, 'stronghold')) {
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

function maximumInfluence(deck: ClassifiedDeck, format: Format): number {
  const stronghold = deck.strongholds[0]
  const role = deck.roles[0]
  const base = format.fixed_influence ?? stronghold?.influence_pool ?? 0
  const fromRole = role?.id.includes('support') ? 8 : role?.id.includes('keeper') ? 3 : 0
  const fromCards = deck.allCards.reduce(
    (sum, card) => sum + (INFLUENCE_MODIFIERS[card.id] ?? 0) * card.quantity,
    0
  )
  return base + fromRole + fromCards
}

export function deckStatistics(deck: ClassifiedDeck, format: Format): DeckStatistics {
  const role = deck.roles[0]
  const { primaryClan, secondaryClan } = deriveClans(format, deck)
  const rallyCards = countCopies(deck.dynastyCards.filter((c) => c.text?.includes('Rally.')))
  const usedInfluence = deck.conflictCards
    .filter((c) => c.faction !== primaryClan)
    .reduce((sum, c) => sum + (c.influence_cost || 0) * c.quantity, 0)

  const extraMinimum = format.rally_raises_minimum ? rallyCards : 0
  const extraMaximum = format.rally_raises_maximum ? rallyCards : 0

  return {
    format,
    primaryClan,
    secondaryClan,
    roleElements: roleElements(role),
    isSeeker: role?.traits?.some((trait) => trait === 'seeker') || false,
    influence: { used: usedInfluence, maximum: maximumInfluence(deck, format) },
    dynastyDeck: {
      size: countCopies(deck.dynastyCards),
      minimum: format.deck_minimum + extraMinimum,
      maximum: format.deck_maximum + extraMaximum,
    },
    conflictDeck: {
      size: countCopies(deck.conflictCards),
      minimum: format.deck_minimum,
      maximum: format.deck_maximum + extraMaximum,
    },
    rallyCards,
    bannedCards: deck.allCards.filter((c) => c.banned_in?.includes(format.id)),
    restrictedCards: deck.allCards.filter((c) => c.restricted_in?.includes(format.id)),
    rotatedCards: deck.allCards.filter((c) => !isInCardPool(c, format)),
  }
}
