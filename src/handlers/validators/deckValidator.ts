import { CardWithVersions, Decklist, DeckValidation, Format } from '@5rdb/api'
import lodash from 'lodash'
import { getValidationData } from './validationData'

export type CardWithQuantity = CardWithVersions & {
  quantity: number
}

type DynastyCards = {
  dynastyCharacters: CardWithQuantity[]
  dynastyEvents: CardWithQuantity[]
  holdings: CardWithQuantity[]
  size: number
}

type ConflictCards = {
  conflictCharacters: CardWithQuantity[]
  conflictEvents: CardWithQuantity[]
  attachments: CardWithQuantity[]
  size: number
}

export type DeckStatistics = {
  maxInfluence: number
  usedInfluence: number
  stronghold: CardWithQuantity | null
  role: CardWithQuantity | null
  strongholds: CardWithQuantity[]
  roles: CardWithQuantity[]
  provinces: CardWithQuantity[]
  dynastyCards: DynastyCards
  conflictCards: ConflictCards
  bannedCards: CardWithQuantity[]
  restrictedCards: CardWithQuantity[]
  rotatedCards: CardWithQuantity[]
  isSeeker: boolean
  roleElements: string[]
  deckMaximum: number
  conflictDeckMinimum: number
  dynastyDeckMinimum: number
  numberOfRallyCards: number
  format: string
  primaryClan: string
  secondaryClan: string
  validationErrors: string[]
}

type DeckCards = {
  strongholds: CardWithQuantity[]
  roles: CardWithQuantity[]
  provinces: CardWithQuantity[]
  conflictCards: CardWithQuantity[]
  dynastyCards: CardWithQuantity[]
  allDeckCards: CardWithQuantity[]
}

// The stronghold's clan (in Skirmish, which has none, the first clan of the dynasty cards)
// and the first other clan of the conflict cards, the splash; '' for none
function deriveClans(
  format: string,
  stronghold: CardWithQuantity | null,
  dynastyCards: CardWithQuantity[],
  conflictCards: CardWithQuantity[]
): { primaryClan: string; secondaryClan: string } {
  let primaryClan = ''
  if (format !== 'skirmish') {
    primaryClan = stronghold?.faction && stronghold.faction !== 'neutral' ? stronghold.faction : ''
  }
  if (primaryClan === '') {
    primaryClan = dynastyCards.filter((c) => c.faction !== 'neutral')[0]?.faction || ''
  }
  const secondaryClan =
    conflictCards.find((c) => c.faction !== primaryClan && c.faction !== 'neutral')?.faction || ''
  return { primaryClan, secondaryClan }
}

function splitCardsToDecks(
  cards: Record<string, number>,
  allCards: readonly CardWithVersions[]
): DeckCards {
  const strongholds: CardWithQuantity[] = []
  const roles: CardWithQuantity[] = []
  const provinces: CardWithQuantity[] = []
  const conflictCards: CardWithQuantity[] = []
  const dynastyCards: CardWithQuantity[] = []
  const allDeckCards: CardWithQuantity[] = []

  Object.entries(cards).forEach((record) => {
    const card = allCards.find((card) => record[0] === card.id)
    if (!card) {
      return
    }
    const cardWithQuantity: CardWithQuantity = { ...card, quantity: record[1] }
    allDeckCards.push(cardWithQuantity)
    if (cardWithQuantity.type === 'stronghold') {
      strongholds.push(cardWithQuantity)
    }
    if (cardWithQuantity.type === 'province') {
      provinces.push(cardWithQuantity)
    }
    if (cardWithQuantity.type === 'role') {
      roles.push(cardWithQuantity)
    }
    if (cardWithQuantity.side === 'conflict') {
      conflictCards.push(cardWithQuantity)
    }
    if (cardWithQuantity.side === 'dynasty') {
      dynastyCards.push(cardWithQuantity)
    }
  })

  return {
    strongholds: strongholds,
    roles: roles,
    provinces: provinces,
    conflictCards: conflictCards,
    dynastyCards: dynastyCards,
    allDeckCards: allDeckCards,
  }
}

function splitConflictCards(cards: CardWithQuantity[]): ConflictCards {
  const conflictCharacters: CardWithQuantity[] = []
  const conflictEvents: CardWithQuantity[] = []
  const attachments: CardWithQuantity[] = []

  let size = 0
  cards.forEach((card) => {
    size += card.quantity
    if (card.type === 'character') {
      conflictCharacters.push(card)
    }
    if (card.type === 'event') {
      conflictEvents.push(card)
    }
    if (card.type === 'attachment') {
      attachments.push(card)
    }
  })

  return {
    conflictCharacters: conflictCharacters,
    conflictEvents: conflictEvents,
    attachments: attachments,
    size: size,
  }
}

function splitDynastyCards(cards: CardWithQuantity[]): DynastyCards {
  const dynastyCharacters: CardWithQuantity[] = []
  const dynastyEvents: CardWithQuantity[] = []
  const holdings: CardWithQuantity[] = []

  let size = 0
  cards.forEach((card) => {
    size += card.quantity
    if (card.type === 'character') {
      dynastyCharacters.push(card)
    }
    if (card.type === 'event') {
      dynastyEvents.push(card)
    }
    if (card.type === 'holding') {
      holdings.push(card)
    }
  })

  return {
    dynastyCharacters: dynastyCharacters,
    dynastyEvents: dynastyEvents,
    holdings: holdings,
    size: size,
  }
}

// Cards are counted by quantity: three copies of a stronghold are three strongholds
function countCopies(cards: CardWithQuantity[]): number {
  return cards.reduce((sum, card) => sum + card.quantity, 0)
}

// Every card on prod has a deck_limit; 3 is the general limit
const DEFAULT_DECK_LIMIT = 3
// These formats allow 2 copies of a card, or fewer if its deck_limit says so
const TWO_COPY_FORMATS = ['skirmish', 'obsidian']

function copyLimit(card: CardWithQuantity, format: string): number {
  const deckLimit = card.deck_limit ?? DEFAULT_DECK_LIMIT
  return TWO_COPY_FORMATS.includes(format) ? Math.min(deckLimit, 2) : deckLimit
}

function validateDecklist(
  stats: DeckStatistics,
  allDeckCards: CardWithQuantity[],
  dynastyCards: CardWithQuantity[],
  conflictCards: CardWithQuantity[]
): string[] {
  const validationErrors: string[] = []
  const tooManyCopies = allDeckCards.filter((c) => c.quantity > copyLimit(c, stats.format))
  if (tooManyCopies.length > 0) {
    validationErrors.push(
      `The deck contains more copies than allowed of: ${tooManyCopies
        .map((c) => `${c.name} (at most ${copyLimit(c, stats.format)})`)
        .join(', ')}`
    )
  }
  allDeckCards
    .filter((c) => c.role_restrictions.length > 0)
    .forEach((c) => {
      if (!stats.roleElements.some((element) => c.role_restrictions.includes(element))) {
        validationErrors.push(`'${c.name}' requires a different role.`)
      }
    })
  if (
    lodash
      .uniq(allDeckCards.map((c) => c.faction))
      .some(
        (faction) =>
          faction !== 'neutral' && faction !== stats.primaryClan && faction !== stats.secondaryClan
      )
  ) {
    validationErrors.push(`Too many splash clans.`)
  }
  if (stats.bannedCards.length > 0) {
    validationErrors.push(
      `The deck contains banned cards: ${stats.bannedCards.map((c) => c.name).join(', ')}`
    )
  }
  if (stats.restrictedCards.length > 1) {
    validationErrors.push(
      `The deck contains more than one restricted card: ${stats.restrictedCards
        .map((c) => c.name)
        .join(', ')}`
    )
  }
  if (stats.rotatedCards.length > 0) {
    validationErrors.push(
      `The deck contains cards from packs that aren't legal in the format: ${stats.rotatedCards
        .map((c) => c.name)
        .join(', ')}`
    )
  }
  const unallowedClans = allDeckCards.filter(
    (c) => !c.allowed_clans || !c.allowed_clans.includes(stats.primaryClan)
  )
  if (unallowedClans.length > 0) {
    validationErrors.push(
      `The deck contains cards that are not allowed in that clan: ${unallowedClans
        .map((c) => c.name)
        .join(', ')}`
    )
  }
  if (
    stats.dynastyCards.size < stats.dynastyDeckMinimum ||
    stats.dynastyCards.size > stats.deckMaximum
  ) {
    validationErrors.push(
      `The dynasty deck must contain between ${stats.dynastyDeckMinimum} and ${stats.deckMaximum} cards.`
    )
  }
  if (
    stats.conflictCards.size < stats.conflictDeckMinimum ||
    stats.conflictCards.size > stats.deckMaximum
  ) {
    validationErrors.push(
      `The conflict deck must contain between ${stats.conflictDeckMinimum} and ${stats.deckMaximum} cards.`
    )
  }

  if (stats.usedInfluence > stats.maxInfluence) {
    validationErrors.push(`The conflict deck uses too much influence.`)
  }

  if (stats.format === 'emerald') {
    if (stats.numberOfRallyCards > 5) {
      validationErrors.push(`The deck contains more than 5 Rally cards.`)
    }
    const splashBannedCards = conflictCards.filter(
      (c) => c.splash_banned_in && c.splash_banned_in.length > 0 && c.faction !== stats.primaryClan
    )
    if (splashBannedCards.length > 0) {
      validationErrors.push(
        `The deck contains splash banned cards: ${splashBannedCards.map((c) => c.name).join(', ')}`
      )
    }
  }

  const provinceCount = countCopies(stats.provinces)
  const strongholdCount = countCopies(stats.strongholds)
  const roleCount = countCopies(stats.roles)
  if (stats.format === 'skirmish') {
    if (provinceCount > 0) {
      validationErrors.push(`Provinces are not allowed in Skirmish Format.`)
    }
    if (strongholdCount > 0) {
      validationErrors.push(`Strongholds are not allowed in Skirmish Format.`)
    }
    if (roleCount > 0) {
      validationErrors.push(`Roles are not allowed in Skirmish Format.`)
    }
  } else {
    if (provinceCount !== 5) {
      validationErrors.push(`A deck must contain exactly 5 provinces.`)
    }
    if (strongholdCount !== 1) {
      validationErrors.push(`A deck must contain exactly 1 stronghold.`)
    }
    if (roleCount > 1) {
      validationErrors.push(`A deck may contain only 1 role.`)
    }
    const singleElementProvinces = stats.provinces.filter(
      (c) => c.elements && c.elements.length === 1
    )
    const multipleElementProvinces = stats.provinces.filter(
      (c) => c.elements && c.elements.length > 1
    )

    let permutations = [singleElementProvinces.map((province) => province.elements![0])]

    multipleElementProvinces.forEach((p) => {
      const newPermutations: string[][] = []
      p.elements!.forEach((element) => {
        permutations.forEach((permutation) => {
          const newPermutation = [...permutation]
          newPermutation.push(element)
          newPermutations.push(newPermutation)
        })
      })
      permutations = [...newPermutations]
    })

    let legal = false

    for (const permutation of permutations) {
      const uniqueElements = lodash.uniq(permutation)
      if (uniqueElements.length === 5) {
        legal = true
      } else if (
        stats.isSeeker &&
        uniqueElements.length === 4 &&
        permutation.filter((element) => stats.roleElements.some((elem) => elem === element))
          .length === 2
      ) {
        legal = true
      }
    }
    if (!legal && stats.provinces.length === 5) {
      validationErrors.push(`The chosen provinces do not cover the needed elements.`)
    }
  }
  return validationErrors
}

export const cardsThatModifyInfluence: { id: string; modifier: number }[] = [
  { id: 'yatakabune-port', modifier: 4 },
]

/**
 * A card is in a format's pool if one of its printings is in a legal pack and, in Emerald
 * Legacy, not rotated. Rotation only applies to Emerald Legacy.
 */
function isInCardPool(card: CardWithVersions, format: Format): boolean {
  const legalPacks = format.legal_packs || []
  return card.versions.some(
    (version) =>
      legalPacks.includes(version.pack_id) && (format.id !== 'emerald' || !version.rotated)
  )
}

function createDeckStatistics(
  cards: Record<string, number>,
  format: Format,
  allCardsWithVersions: readonly CardWithVersions[]
): DeckStatistics {
  const formatId = format.id
  const { strongholds, provinces, roles, conflictCards, dynastyCards, allDeckCards } =
    splitCardsToDecks(cards || {}, allCardsWithVersions)
  const dynastyCardsWrapper = splitDynastyCards(dynastyCards)
  const conflictCardsWrapper = splitConflictCards(conflictCards)
  const stronghold = strongholds.length > 0 ? strongholds[0] : null
  const role = roles.length > 0 ? roles[0] : null
  const baseInfluence = formatId === 'skirmish' ? 6 : (stronghold?.influence_pool ?? 0)
  const extraInfluenceFromRole = role
    ? role.id.includes('support')
      ? 8
      : role.id.includes('keeper')
        ? 3
        : 0
    : 0
  const extraInfluenceFromCards = cardsThatModifyInfluence
    .filter((card) => cards[card.id] && cards[card.id] > 0)
    .map((card) => card.modifier * cards[card.id])
    .reduce((a, b) => a + b, 0)
  const maxInfluence = baseInfluence + extraInfluenceFromRole + extraInfluenceFromCards
  const roleElements =
    role?.traits?.filter((trait) =>
      ['air', 'earth', 'fire', 'water', 'void', 'seeker', 'keeper'].includes(trait)
    ) || []
  const isSeeker = role?.traits?.some((trait) => trait === 'seeker') || false
  const numberOfRallyCards = dynastyCards
    .filter((c) => c.text?.includes('Rally.'))
    .map((c) => c.quantity)
    .reduce((a, b) => a + b, 0)
  const { primaryClan, secondaryClan } = deriveClans(
    format.id,
    stronghold,
    dynastyCards,
    conflictCards
  )
  const usedInfluence = conflictCards
    .filter((c) => c.faction !== primaryClan)
    .map((c) => (c.influence_cost || 0) * c.quantity)
    .reduce((a, b) => a + b, 0)
  const bannedCards = allDeckCards.filter((c) => c.banned_in?.includes(formatId))
  const restrictedCards = allDeckCards.filter((c) => c.restricted_in?.includes(formatId))
  const rotatedCards = allDeckCards.filter((c) => !isInCardPool(c, format))

  const deckMaximum =
    formatId === 'skirmish' ? 35 : formatId === 'obsidian' ? 45 + numberOfRallyCards : 45
  const deckMinimum = formatId === 'skirmish' ? 30 : 40
  const dynastyDeckMinimum =
    formatId === 'emerald' || formatId === 'obsidian'
      ? deckMinimum + numberOfRallyCards
      : deckMinimum

  const stats: DeckStatistics = {
    maxInfluence: maxInfluence,
    usedInfluence: usedInfluence,
    stronghold: stronghold,
    role: role,
    strongholds: strongholds,
    roles: roles,
    provinces: provinces,
    dynastyCards: dynastyCardsWrapper,
    conflictCards: conflictCardsWrapper,
    isSeeker: isSeeker,
    roleElements: roleElements,
    deckMaximum: deckMaximum,
    conflictDeckMinimum: deckMinimum,
    dynastyDeckMinimum: dynastyDeckMinimum,
    numberOfRallyCards: numberOfRallyCards,
    format: format.id,
    primaryClan: primaryClan,
    secondaryClan: secondaryClan,
    bannedCards: bannedCards,
    restrictedCards: restrictedCards,
    rotatedCards: rotatedCards,
    validationErrors: [],
  }

  stats.validationErrors = validateDecklist(stats, allDeckCards, dynastyCards, conflictCards)

  return stats
}

/** Validates a deck against the rules of a format, see DeckValidation */
export async function validateDeck(
  cards: Record<string, number>,
  formatId: string
): Promise<DeckValidation> {
  const { cards: allCardsWithVersions, formats: allFormats } = await getValidationData()
  const format = allFormats.find((format) => format.id === formatId)
  if (!format) {
    return {
      valid: false,
      errors: ['Illegal format supplied'],
    }
  }
  // A card with 0 copies isn't in the deck
  const cardsInDeck = Object.fromEntries(
    Object.entries(cards).filter(([, quantity]) => quantity > 0)
  )
  const stats = createDeckStatistics(cardsInDeck, format, allCardsWithVersions)
  const validationErrors = stats.validationErrors
  return {
    valid: validationErrors.length === 0,
    errors: validationErrors,
    statistics: {
      influence: { used: stats.usedInfluence, maximum: stats.maxInfluence },
      dynastyDeck: {
        size: stats.dynastyCards.size,
        minimum: stats.dynastyDeckMinimum,
        maximum: stats.deckMaximum,
      },
      conflictDeck: {
        size: stats.conflictCards.size,
        minimum: stats.conflictDeckMinimum,
        maximum: stats.deckMaximum,
      },
    },
    primary_clan: stats.primaryClan,
    secondary_clan: stats.secondaryClan,
  }
}

/** The clans the cards make a deck of the format, as a decklist stores them */
export async function deckClans(
  cards: Record<string, number>,
  formatId: string
): Promise<Pick<Decklist, 'primary_clan' | 'secondary_clan'>> {
  const { cards: allCardsWithVersions, formats } = await getValidationData()
  // Like validateDeck: no clans for an unknown format
  if (!formats.some((format) => format.id === formatId)) {
    return {}
  }
  const { strongholds, dynastyCards, conflictCards } = splitCardsToDecks(
    cards,
    allCardsWithVersions
  )
  const { primaryClan, secondaryClan } = deriveClans(
    formatId,
    strongholds[0] ?? null,
    dynastyCards,
    conflictCards
  )
  return { primary_clan: primaryClan, secondary_clan: secondaryClan }
}
