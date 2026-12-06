import type { Knex } from 'knex'
import type {
  Card,
  CardInput,
  Clearable,
  CardInPack,
  Cycle,
  CycleInput,
  Deck,
  Decklist,
  DecklistComment,
  Format,
  FormatInput,
  Pack,
  PackInput,
  Ruling,
  Trait,
  User,
} from '@5rdb/api'

export interface UserCollectionRow {
  user_id: string
  updated_at: string | null
  acknowledged_pack_ids: string[]
}

export interface OwnedPack {
  pack_id: string
  quantity: number
}

// The server's trust boundary: Knex returns whatever the database sends. Keep in line with
// the migrations.
declare module 'knex/types/tables' {
  interface Tables {
    cards: Knex.CompositeTableType<Card, CardInput, Partial<CardInput>>
    cards_in_packs: Knex.CompositeTableType<CardInPack, Clearable<CardInPack>, Partial<CardInPack>>
    cycles: Knex.CompositeTableType<Cycle, CycleInput & { rotated?: boolean }, Partial<Cycle>>
    decks: Knex.CompositeTableType<Deck, Clearable<Deck>, Partial<Omit<Deck, 'id' | 'owner_id'>>>
    decklists: Knex.CompositeTableType<
      Decklist,
      Clearable<Decklist>,
      Partial<Omit<Decklist, 'id' | 'deck_id' | 'owner_id'>>
    >
    decklist_comments: Knex.CompositeTableType<
      DecklistComment,
      Clearable<DecklistComment>,
      Partial<Pick<DecklistComment, 'comment' | 'edited_at'>>
    >
    formats: Knex.CompositeTableType<Format, FormatInput, Partial<FormatInput>>
    packs: Knex.CompositeTableType<Omit<Pack, 'size'>, PackInput, Partial<PackInput>>
    rulings: Knex.CompositeTableType<Ruling, Clearable<Ruling>, Partial<Ruling>>
    traits: Trait
    user_collections: Knex.CompositeTableType<
      UserCollectionRow,
      Partial<UserCollectionRow> & Pick<UserCollectionRow, 'user_id'>,
      Partial<Omit<UserCollectionRow, 'user_id'>>
    >
    user_packs: Knex.CompositeTableType<OwnedPack & { user_id: string }>
    // public_id has a database default. Known mismatch: name and roles are nullable.
    users: Knex.CompositeTableType<
      User,
      Omit<User, 'public_id'>,
      Partial<Omit<User, 'id' | 'public_id'>>
    >
  }
}
