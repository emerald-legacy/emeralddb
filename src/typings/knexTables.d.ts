import type { Knex } from 'knex'
import type {
  Card,
  CardInput,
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

// The server's trust boundary: Knex returns whatever the database sends. Keep in line with
// the migrations. Known mismatch: nullable columns come back as `null`, the API types
// declare them optional.
declare module 'knex/types/tables' {
  interface Tables {
    cards: Knex.CompositeTableType<Card, CardInput, Partial<CardInput>>
    cards_in_packs: CardInPack
    cycles: Knex.CompositeTableType<Cycle, CycleInput & { rotated?: boolean }, Partial<Cycle>>
    decks: Knex.CompositeTableType<Deck, Deck, Partial<Omit<Deck, 'id' | 'owner_id'>>>
    decklists: Knex.CompositeTableType<
      Decklist,
      Decklist,
      Partial<Omit<Decklist, 'id' | 'deck_id' | 'owner_id' | 'published_date'>> & {
        published_date?: Date | null
      }
    >
    decklist_comments: Knex.CompositeTableType<
      DecklistComment,
      DecklistComment,
      Partial<Pick<DecklistComment, 'comment' | 'edited_at'>>
    >
    formats: Knex.CompositeTableType<Format, FormatInput, Partial<FormatInput>>
    packs: Knex.CompositeTableType<
      Omit<Pack, 'size'>,
      Omit<PackInput, 'size'>,
      Partial<Omit<PackInput, 'size'>>
    >
    rulings: Ruling
    traits: Trait
    // public_id has a database default. Known mismatch: name and roles are nullable.
    users: Knex.CompositeTableType<
      User,
      Omit<User, 'public_id'>,
      Partial<Omit<User, 'id' | 'public_id'>>
    >
  }
}
