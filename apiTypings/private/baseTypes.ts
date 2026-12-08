// The values of the lookup tables `factions`, `sides` and `types`, which only migrations fill
export type Clan =
  'crab' | 'crane' | 'dragon' | 'lion' | 'mantis' | 'phoenix' | 'scorpion' | 'unicorn'
export type Faction = Clan | 'neutral' | 'shadowlands'
export type CardSide = 'conflict' | 'dynasty' | 'province' | 'role' | 'treaty'
export type CardType =
  | 'attachment'
  | 'character'
  | 'event'
  | 'holding'
  | 'province'
  | 'role'
  | 'stronghold'
  | 'treaty'
  | 'warlord'

export interface Card {
  id: string
  name: string
  name_extra: string | null
  faction: Faction
  side: CardSide
  type: CardType
  is_unique: boolean
  role_restrictions: string[]
  text: string | null
  restricted_in: string[] | null
  banned_in: string[] | null
  allowed_clans: string[] | null
  traits: string[] | null
  cost: string | null
  deck_limit: number | null
  influence_cost: number | null
  role_influence: number | null
  influence_modifier: number | null
  // Province Card Info
  elements: string[] | null
  strength: string | null
  // Stronghold Card Info
  glory: number | null
  fate: number | null
  honor: number | null
  influence_pool: number | null
  // Holding Card Info
  strength_bonus: string | null
  // Character Card Info
  military: string | null
  political: string | null
  // Attachment Card Info
  military_bonus: string | null
  political_bonus: string | null
}

export interface Ruling {
  id: number
  card_id: string
  text: string
  source: string | null
  link: string | null
}

export interface Pack {
  id: string
  name: string
  position: number
  size: number
  released_at: string | null
  publisher_id: string | null
  cycle_id: string
  rotated: boolean
}

export interface CardInPack {
  card_id: string
  pack_id: string
  flavor: string | null
  illustrator: string | null
  image_url: string | null
  position: string | null
  quantity: number | null
  rotated: boolean
}

export interface Cycle {
  id: string
  name: string
  position: number
  size: number
  rotated: boolean
  publisher: 'ffg' | 'emerald-legacy'
}

export interface Trait {
  id: string
  name: string
}

export interface RoleRestriction {
  id: string
  name: string
}

export interface Format {
  id: string
  name: string
  legal_packs: string[] | null
  supported: boolean
  position: number
  maintainer: string | null
  description: string | null
  info_link: string | null
  deck_minimum: number
  deck_maximum: number
  max_copies: number
  card_types: CardType[] | null
  fixed_influence: number | null
  rally_raises_minimum: boolean
  rally_raises_maximum: boolean
  uses_rotation: boolean
}

export type UserRole = 'data_admin' | 'rules_admin'

export interface User {
  // The Auth0 id: only sent to the user themselves (/users/me)
  id: string
  // Stands for the user in public responses; reveals nothing about the account
  public_id: string
  name: string
  roles: UserRole[]
}

export interface Deck {
  id: string
  // The owner's public_id
  owner_id: string
  forked_from: string | null
}

export interface Decklist {
  id: string
  deck_id: string
  format: string
  name: string
  primary_clan: string | null
  secondary_clan: string | null
  description: string | null
  version_number: string
  cards: Record<string, number>
  card_pack_ids: Record<string, string> | null
  published_date: string | null
  created_at: string
  // The owner's public_id
  owner_id: string
}

export interface DecklistComment {
  id: string
  decklist_id: string
  parent_comment_id: string | null
  // The author's public_id
  author_id: string
  comment: string
  created_at: string
  edited_at: string | null
}

export interface DeckSize {
  size: number
  minimum: number
  maximum: number
}

export interface DeckValidationStatistics {
  influence: { used: number; maximum: number }
  dynastyDeck: DeckSize
  conflictDeck: DeckSize
}

export interface DeckValidation {
  valid: boolean
  errors: string[]
  // Missing for an unknown format
  statistics?: DeckValidationStatistics
  primary_clan?: string
  secondary_clan?: string
}

/**
 * not_allowed_in_format: no deck of the format may contain it (Shadowlands and draft cards,
 * other card types in Skirmish); rotated: out of Emerald Legacy; not_in_card_pool: no
 * printing in the format's packs; clan, role: not allowed for the deck's clan or role
 */
export type CardLegalityReason =
  'not_allowed_in_format' | 'rotated' | 'not_in_card_pool' | 'banned' | 'clan' | 'role'

export interface CardLegality {
  legal: boolean
  reason?: CardLegalityReason
  restricted?: boolean
  copies: number
}

export interface FormatLegality {
  format: string
  cards: Record<string, CardLegality>
}

export interface CardFormatsLegality {
  card: string
  formats: Record<string, CardLegality>
}

export interface CollectionPack {
  pack_id: string
  // 0: not owned
  quantity: number
  max_quantity: number
  // Ownable, and the player hasn't been told about it yet
  is_new: boolean
}

export interface Collection {
  // null: never set up
  updated_at: string | null
  // Every pack the player can own
  packs: CollectionPack[]
  // Owned copies per card id; cards that aren't owned are left out
  card_copies: Record<string, number>
}

export interface Statistics {
  decks: number
  deck_owners: number
  accounts: number
  published_decks: number
  decks_per_format: { format: string; decks: number }[]
}
