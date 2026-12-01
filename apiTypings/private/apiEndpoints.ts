import {
  Card,
  Cycle,
  Deck,
  Decklist,
  Ruling,
  Pack,
  User,
  CardInPack,
  Trait,
  Format,
  DeckValidation,
  DecklistComment,
  FormatLegality,
  CardFormatsLegality,
} from './baseTypes'
import {
  CardWithVersions,
  CardWithDetails,
  DeckWithVersions,
  DecklistWithUser,
  DecklistCommentWithUser,
  PublishedDecklistWithExtraInfo,
} from './compositeTypes'

// Optional columns may also be sent as null, which clears them in the database
export type Clearable<Row> = {
  [Column in keyof Row]: undefined extends Row[Column] ? Row[Column] | null : Row[Column]
}

export type CardInput = Clearable<Card>

export type PackInput = Clearable<
  Omit<Pack, 'size' | 'rotated' | 'released_at'> & {
    rotated?: boolean
    // A string in JSON, which the server converts to a Date
    released_at?: Date | string
  }
>

export type CycleInput = Omit<Cycle, 'rotated'>

export type FormatInput = Clearable<Format>

export interface Cards$findAll {
  response: CardWithVersions[]
}

export interface Cards$find {
  request: { params: { cardId: string } }
  response: CardWithDetails
}

export interface Cards$legality {
  request: { params: { cardId: string } }
  response: CardFormatsLegality
}

export interface Cards$update {
  request: { params: { cardId: string }; body: Omit<CardInput, 'id'> }
  response: Card
}

export interface Cards$rename {
  request: {
    params: { cardId: string }
    body: { existingCardId: string; newCardId: string; name: string; nameExtra?: string }
  }
  response: Card
}

export interface Cards$create {
  request: { body: CardInput }
  response: Card
}

export interface Cards$delete {
  request: { params: { cardId: string }; query?: { replacement?: string } }
}

export interface Formats$insertOrUpdate {
  request: { params: { id: string }; body: Omit<FormatInput, 'id'> }
  response: Format
}

export interface Formats$findAll {
  response: Format[]
}

// With `clan` and `role` (a role card's id), the legality for a deck of that clan and role
export interface Formats$legality {
  request: { params: { formatId: string }; query?: { clan?: string; role?: string } }
  response: FormatLegality
}

export interface Packs$findAll {
  response: Pack[]
}

export interface Packs$create {
  request: { params: { id: string }; body: Omit<PackInput, 'id'> }
  response: Pack
}

export interface Cycles$findAll {
  response: Cycle[]
}

export interface Cycles$create {
  request: { params: { id: string }; body: Omit<CycleInput, 'id'> }
  response: Cycle
}

export interface Cycles$rotate {
  request: { params: { id: string } }
}

export interface Users$me {
  response: User
}

export interface Users$update {
  request: { body: { name: string } }
  response: User
}

export interface Decks$create {
  // deckId: a UUID chosen by the client; creating again with it returns the same deck
  request: { params: { deckId: string }; body: { forkedFrom?: string | undefined } }
  response: Deck
}

export interface CardInPacks$insertOrUpdate {
  request: {
    params: { cardId: string; packId: string }
    body: Omit<CardInPack, 'card_id' | 'pack_id'>
  }
  response: CardInPack
}

export interface CardInPacks$delete {
  request: { params: { cardId: string; packId: string } }
}

export interface Decks$find {
  request: { params: { deckId: string } }
  response: DeckWithVersions
}

export interface Decks$findForUser {
  response: DeckWithVersions[]
}

export interface Decks$delete {
  request: { params: { deckId: string } }
}

export interface Decklists$create {
  // decklistId: a UUID chosen by the client; saving again with it returns the version saved before
  request: {
    params: { decklistId: string }
    body: Omit<
      Decklist,
      'id' | 'created_at' | 'owner_id' | 'published_date' | 'primary_clan' | 'secondary_clan'
    >
  }
  response: Decklist
}

export interface Decklists$find {
  request: { params: { decklistId: string } }
  response: DecklistWithUser
}

export interface Decklists$delete {
  request: { params: { decklistId: string } }
}

export interface Decklists$validate {
  request: { body: { cards: Record<string, number>; format: string } }
  response: DeckValidation
}

export interface Decklists$findAllPublished {
  response: PublishedDecklistWithExtraInfo[]
}

export interface Decklists$publish {
  request: { params: { decklistId: string } }
  response: Decklist
}

export interface Decklists$unpublish {
  request: { params: { decklistId: string } }
  response: Decklist
}

export interface Ruling$findAll {
  response: Ruling[]
}

export interface Ruling$create {
  request: { body: Omit<Ruling, 'id'> }
  response: Ruling
}

export interface Ruling$update {
  request: { params: { rulingId: string }; body: Omit<Ruling, 'id'> }
  response: Ruling
}

export interface Ruling$delete {
  request: { params: { rulingId: string } }
}

export interface DecklistComments$findForDecklist {
  request: { params: { decklistId: string } }
  response: DecklistCommentWithUser[]
}

export interface DecklistComments$create {
  request: {
    params: { decklistId: string }
    body: { comment: string; parent_comment_id?: string }
  }
  response: DecklistComment
}

export interface DecklistComments$delete {
  request: { params: { id: string } }
}

export interface DecklistComments$update {
  request: { params: { id: string }; body: { comment: string } }
}

export interface Pack$import {
  request: {
    body: {
      pack: Pack
      cards: Card[]
      cardsInPack: CardInPack[]
      // Optional for exports from instances that don't export traits
      traits?: Trait[]
    }
  }
}

export interface Pack$export {
  request: { params: { id: string } }
  response: {
    pack: Pack
    cards: Card[]
    cardsInPack: CardInPack[]
    traits: Trait[]
  }
}

export interface Pack$rotate {
  request: { params: { id: string } }
}

export interface Traits$insertOrUpdate {
  request: { params: { id: string }; body: Omit<Trait, 'id'> }
  response: Trait
}

export interface Traits$delete {
  request: { params: { id: string } }
}

export interface Traits$findAll {
  response: Trait[]
}

export interface Config$auth0 {
  response: { domain: string; clientId: string; audience: string }
}

export interface Config$betaUrl {
  response: { betaUrl: string }
}
