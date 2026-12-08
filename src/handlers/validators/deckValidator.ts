import { Decklist, DeckValidation } from '@5rdb/api'
import { getValidationData } from './validationData'
import { classifyDeck } from './classifyDeck'
import { deckStatistics, deriveClans } from './deckStatistics'
import { DECK_RULES } from './deckRules'

export async function validateDeck(
  cards: Record<string, number>,
  formatId: string
): Promise<DeckValidation> {
  const { cards: allCards, formats } = await getValidationData()
  const format = formats.find((format) => format.id === formatId)
  if (!format) {
    return {
      valid: false,
      errors: ['Illegal format supplied'],
    }
  }
  const cardsInDeck = Object.fromEntries(
    Object.entries(cards).filter(([, quantity]) => quantity > 0)
  )
  const deck = classifyDeck(cardsInDeck, allCards)
  const stats = deckStatistics(deck, format)
  const errors = DECK_RULES.flatMap((rule) => rule(deck, stats))
  return {
    valid: errors.length === 0,
    errors,
    statistics: {
      influence: stats.influence,
      dynastyDeck: stats.dynastyDeck,
      conflictDeck: stats.conflictDeck,
    },
    primary_clan: stats.primaryClan,
    secondary_clan: stats.secondaryClan,
  }
}

export async function deckClans(
  cards: Record<string, number>,
  formatId: string
): Promise<Partial<Pick<Decklist, 'primary_clan' | 'secondary_clan'>>> {
  const { cards: allCards, formats } = await getValidationData()
  const format = formats.find((format) => format.id === formatId)
  if (!format) {
    return {}
  }
  const { primaryClan, secondaryClan } = deriveClans(format, classifyDeck(cards, allCards))
  return { primary_clan: primaryClan, secondary_clan: secondaryClan }
}
