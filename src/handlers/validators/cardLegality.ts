import { CardLegality, CardWithVersions, Format } from '@5rdb/api'

// Every card on prod has a deck_limit; 3 is the general limit
export const DEFAULT_DECK_LIMIT = 3
const TWO_COPY_FORMATS = ['skirmish', 'obsidian']
const SKIRMISH_TYPES = ['character', 'event', 'attachment', 'holding']
const ROLE_ELEMENTS = ['air', 'earth', 'fire', 'water', 'void', 'seeker', 'keeper']

export function copyLimit(card: Pick<CardWithVersions, 'deck_limit'>, formatId: string): number {
  const deckLimit = card.deck_limit ?? DEFAULT_DECK_LIMIT
  return TWO_COPY_FORMATS.includes(formatId) ? Math.min(deckLimit, 2) : deckLimit
}

export function isInCardPool(card: CardWithVersions, format: Format): boolean {
  const legalPacks = format.legal_packs || []
  return card.versions.some(
    (version) =>
      legalPacks.includes(version.pack_id) && (format.id !== 'emerald' || !version.rotated)
  )
}

export function roleElements(role: Pick<CardWithVersions, 'traits'> | null | undefined): string[] {
  return role?.traits?.filter((trait) => ROLE_ELEMENTS.includes(trait)) ?? []
}

export function isAllowedInFormat(
  card: Pick<CardWithVersions, 'faction' | 'text' | 'type'>,
  formatId: string
): boolean {
  if (card.faction === 'shadowlands' || card.text?.includes('Draft format only.')) {
    return false
  }
  return formatId !== 'skirmish' || SKIRMISH_TYPES.includes(card.type)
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
  const copies = copyLimit(card, format.id)
  if (!isAllowedInFormat(card, format.id)) {
    return { legal: false, reason: 'not_allowed_in_format', copies }
  }
  if (!isInCardPool(card, format)) {
    const isRotated = format.id === 'emerald' && card.versions.some((version) => version.rotated)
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
