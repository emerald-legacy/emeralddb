import { CardLegality, CardWithVersions, Format } from '@5rdb/api'

// Every card on prod has a deck_limit; 3 is the general limit
const DEFAULT_DECK_LIMIT = 3
// These formats allow 2 copies of a card, or fewer if its deck_limit says so
const TWO_COPY_FORMATS = ['skirmish', 'obsidian']
// The card types a Skirmish deck may contain
const SKIRMISH_TYPES = ['character', 'event', 'attachment', 'holding']
// The traits of a role that role restrictions refer to
const ROLE_ELEMENTS = ['air', 'earth', 'fire', 'water', 'void', 'seeker', 'keeper']

/** How many copies of the card a deck of the format may contain */
export function copyLimit(card: Pick<CardWithVersions, 'deck_limit'>, formatId: string): number {
  const deckLimit = card.deck_limit ?? DEFAULT_DECK_LIMIT
  return TWO_COPY_FORMATS.includes(formatId) ? Math.min(deckLimit, 2) : deckLimit
}

/**
 * A card is in a format's pool if one of its printings is in a legal pack and, in Emerald
 * Legacy, not rotated. Rotation only applies to Emerald Legacy.
 */
export function isInCardPool(card: CardWithVersions, format: Format): boolean {
  const legalPacks = format.legal_packs || []
  return card.versions.some(
    (version) =>
      legalPacks.includes(version.pack_id) && (format.id !== 'emerald' || !version.rotated)
  )
}

/** The traits of a role card that role restrictions refer to */
export function roleElements(role: Pick<CardWithVersions, 'traits'> | null | undefined): string[] {
  return role?.traits?.filter((trait) => ROLE_ELEMENTS.includes(trait)) ?? []
}

/**
 * Whether a deck of the format may contain the card at all, whatever its pool: no Shadowlands
 * and draft cards, and in Skirmish only characters, events, attachments and holdings
 */
export function isAllowedInFormat(
  card: Pick<CardWithVersions, 'faction' | 'text' | 'type'>,
  formatId: string
): boolean {
  if (card.faction === 'shadowlands' || card.text?.includes('Draft format only.')) {
    return false
  }
  return formatId !== 'skirmish' || SKIRMISH_TYPES.includes(card.type)
}

/** The deck a card is checked for: its clan and the elements of its role */
export interface DeckContext {
  clan: string
  roleElements: string[]
}

/**
 * Whether a card may be in a deck of the format and how many times. Without a deck, only
 * the format's rules apply; with one, also its clan, splash bans and role.
 */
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
    const isSplashBanned =
      format.id === 'emerald' &&
      (card.splash_banned_in?.length ?? 0) > 0 &&
      card.faction !== deck.clan
    if (isSplashBanned) {
      return { legal: false, reason: 'splash_banned', copies }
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
