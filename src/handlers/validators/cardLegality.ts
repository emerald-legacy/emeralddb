import { CardLegality, CardType, CardWithVersions, Format } from '@5rdb/api'

// Every card on prod has a deck_limit; 3 is the general limit
export const DEFAULT_DECK_LIMIT = 3
const ROLE_ELEMENTS = ['air', 'earth', 'fire', 'water', 'void', 'seeker', 'keeper']

export function copyLimit(
  card: Pick<CardWithVersions, 'deck_limit'>,
  format: Pick<Format, 'max_copies'>
): number {
  return Math.min(card.deck_limit ?? DEFAULT_DECK_LIMIT, format.max_copies)
}

export function allowsCardType(format: Pick<Format, 'card_types'>, type: CardType): boolean {
  return format.card_types === null || format.card_types.includes(type)
}

export function isInCardPool(card: CardWithVersions, format: Format): boolean {
  const legalPacks = format.legal_packs || []
  return card.versions.some(
    (version) => legalPacks.includes(version.pack_id) && !(format.uses_rotation && version.rotated)
  )
}

export function roleElements(role: Pick<CardWithVersions, 'traits'> | null | undefined): string[] {
  return role?.traits?.filter((trait) => ROLE_ELEMENTS.includes(trait)) ?? []
}

export function isAllowedInFormat(
  card: Pick<CardWithVersions, 'faction' | 'text' | 'type'>,
  format: Pick<Format, 'card_types'>
): boolean {
  if (card.faction === 'shadowlands' || card.text?.includes('Draft format only.')) {
    return false
  }
  return allowsCardType(format, card.type)
}

export interface DeckContext {
  clan: string
  roleElements: string[]
}

export function cardLegality(
  card: CardWithVersions,
  format: Format,
  deck?: DeckContext
): CardLegality {
  const copies = copyLimit(card, format)
  if (!isAllowedInFormat(card, format)) {
    return { legal: false, reason: 'not_allowed_in_format', copies }
  }
  if (!isInCardPool(card, format)) {
    const isRotated = format.uses_rotation && card.versions.some((version) => version.rotated)
    return { legal: false, reason: isRotated ? 'rotated' : 'not_in_card_pool', copies }
  }
  if (card.banned_in?.includes(format.id)) {
    return { legal: false, reason: 'banned', copies }
  }
  if (deck) {
    if (deck.clan && !card.allowed_clans?.includes(deck.clan)) {
      return { legal: false, reason: 'clan', copies }
    }
    const fitsRole =
      card.role_restrictions.length === 0 ||
      deck.roleElements.some((element) => card.role_restrictions.includes(element))
    if (!fitsRole) {
      return { legal: false, reason: 'role', copies }
    }
  }
  return card.restricted_in?.includes(format.id)
    ? { legal: true, restricted: true, copies }
    : { legal: true, copies }
}
