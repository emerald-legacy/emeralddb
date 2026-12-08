import lodash from 'lodash'
import { copyLimit, isAllowedInFormat } from './cardLegality'
import { CardWithQuantity, ClassifiedDeck, countCopies } from './classifyDeck'
import { DeckStatistics } from './deckStatistics'

// Each rule returns its errors, none if the deck keeps it
export type DeckRule = (deck: ClassifiedDeck, stats: DeckStatistics) => string[]

function names(cards: CardWithQuantity[]): string {
  return cards.map((c) => c.name).join(', ')
}

export const tooManyCopies: DeckRule = (deck, stats) => {
  const cards = deck.allCards.filter((c) => c.quantity > copyLimit(c, stats.formatId))
  return cards.length > 0
    ? [
        `The deck contains more copies than allowed of: ${cards
          .map((c) => `${c.name} (at most ${copyLimit(c, stats.formatId)})`)
          .join(', ')}`,
      ]
    : []
}

// Skirmish has its own errors for these types (keyCards)
const SKIRMISH_OWN_ERRORS = ['province', 'stronghold', 'role']

export const allowedInFormat: DeckRule = (deck, stats) => {
  const cards = deck.allCards.filter(
    (c) =>
      !isAllowedInFormat(c, stats.formatId) &&
      !(stats.formatId === 'skirmish' && SKIRMISH_OWN_ERRORS.includes(c.type))
  )
  return cards.length > 0
    ? [`The deck contains cards that aren't allowed in the format: ${names(cards)}`]
    : []
}

export const roleRestrictions: DeckRule = (deck, stats) =>
  deck.allCards
    .filter(
      (c) =>
        c.role_restrictions.length > 0 &&
        !stats.roleElements.some((element) => c.role_restrictions.includes(element))
    )
    .map((c) => `'${c.name}' requires a different role.`)

export const splashClans: DeckRule = (deck, stats) =>
  lodash
    .uniq(deck.allCards.map((c) => c.faction))
    .some(
      (faction) =>
        faction !== 'neutral' && faction !== stats.primaryClan && faction !== stats.secondaryClan
    )
    ? ['Too many splash clans.']
    : []

export const bannedCards: DeckRule = (_deck, stats) =>
  stats.bannedCards.length > 0
    ? [`The deck contains banned cards: ${names(stats.bannedCards)}`]
    : []

export const restrictedCards: DeckRule = (_deck, stats) =>
  stats.restrictedCards.length > 1
    ? [`The deck contains more than one restricted card: ${names(stats.restrictedCards)}`]
    : []

export const rotatedCards: DeckRule = (_deck, stats) =>
  stats.rotatedCards.length > 0
    ? [
        `The deck contains cards from packs that aren't legal in the format: ${names(stats.rotatedCards)}`,
      ]
    : []

export const allowedClans: DeckRule = (deck, stats) => {
  const cards = deck.allCards.filter(
    (c) => !c.allowed_clans || !c.allowed_clans.includes(stats.primaryClan)
  )
  return cards.length > 0
    ? [`The deck contains cards that are not allowed in that clan: ${names(cards)}`]
    : []
}

export const dynastyDeckSize: DeckRule = (_deck, { dynastyDeck }) =>
  dynastyDeck.size < dynastyDeck.minimum || dynastyDeck.size > dynastyDeck.maximum
    ? [
        `The dynasty deck must contain between ${dynastyDeck.minimum} and ${dynastyDeck.maximum} cards.`,
      ]
    : []

export const conflictDeckSize: DeckRule = (_deck, { conflictDeck }) =>
  conflictDeck.size < conflictDeck.minimum || conflictDeck.size > conflictDeck.maximum
    ? [
        `The conflict deck must contain between ${conflictDeck.minimum} and ${conflictDeck.maximum} cards.`,
      ]
    : []

export const influence: DeckRule = (_deck, stats) =>
  stats.influence.used > stats.influence.maximum
    ? ['The conflict deck uses too much influence.']
    : []

export const rallyCards: DeckRule = (_deck, stats) =>
  stats.formatId === 'emerald' && stats.rallyCards > 5
    ? ['The deck contains more than 5 Rally cards.']
    : []

export const keyCards: DeckRule = (deck, stats) => {
  const provinces = countCopies(deck.provinces)
  const strongholds = countCopies(deck.strongholds)
  const roles = countCopies(deck.roles)
  if (stats.formatId === 'skirmish') {
    return [
      ...(provinces > 0 ? ['Provinces are not allowed in Skirmish Format.'] : []),
      ...(strongholds > 0 ? ['Strongholds are not allowed in Skirmish Format.'] : []),
      ...(roles > 0 ? ['Roles are not allowed in Skirmish Format.'] : []),
    ]
  }
  return [
    ...(provinces !== 5 ? ['A deck must contain exactly 5 provinces.'] : []),
    ...(strongholds !== 1 ? ['A deck must contain exactly 1 stronghold.'] : []),
    ...(roles > 1 ? ['A deck may contain only 1 role.'] : []),
  ]
}

// Five different elements; a seeker may have four, with its role's element twice
export const provinceElements: DeckRule = (deck, stats) => {
  if (stats.formatId === 'skirmish' || deck.provinces.length !== 5) {
    return []
  }
  const elementsPerProvince = deck.provinces.map((c) => c.elements ?? [])
  // One permutation per choice of element on each multi-element province
  let permutations = [elementsPerProvince.filter((elements) => elements.length === 1).flat()]
  for (const elements of elementsPerProvince.filter((elements) => elements.length > 1)) {
    permutations = elements.flatMap((element) =>
      permutations.map((permutation) => [...permutation, element])
    )
  }
  const covered = permutations.some((permutation) => {
    const uniqueElements = lodash.uniq(permutation)
    return (
      uniqueElements.length === 5 ||
      (stats.isSeeker &&
        uniqueElements.length === 4 &&
        permutation.filter((element) => stats.roleElements.includes(element)).length === 2)
    )
  })
  return covered ? [] : ['The chosen provinces do not cover the needed elements.']
}

// In the order their errors are listed
export const DECK_RULES: DeckRule[] = [
  tooManyCopies,
  allowedInFormat,
  roleRestrictions,
  splashClans,
  bannedCards,
  restrictedCards,
  rotatedCards,
  allowedClans,
  dynastyDeckSize,
  conflictDeckSize,
  influence,
  rallyCards,
  keyCards,
  provinceElements,
]
