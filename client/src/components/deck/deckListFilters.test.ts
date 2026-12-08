import test from 'ava'
import type { Card, CardType, DecklistWithExtraInfo, UserDeck } from '@5rdb/api'
import {
  activeFilterCount,
  compareDecks,
  isIllegal,
  latestVersion,
  matchesFilters,
  NO_FILTERS,
} from './deckListFilters'

function card(id: string, name: string, type: CardType): Card {
  return {
    id,
    name,
    name_extra: null,
    faction: 'crab',
    side: 'province',
    type,
    is_unique: false,
    role_restrictions: [],
    text: null,
    restricted_in: null,
    banned_in: null,
    allowed_clans: null,
    traits: null,
    cost: null,
    deck_limit: 1,
    influence_cost: null,
    role_influence: null,
    influence_modifier: null,
    elements: null,
    strength: null,
    glory: null,
    fate: null,
    honor: null,
    influence_pool: null,
    strength_bonus: null,
    military: null,
    political: null,
    military_bonus: null,
    political_bonus: null,
  }
}

function version(id: string, fields: Partial<DecklistWithExtraInfo> = {}): DecklistWithExtraInfo {
  return {
    id,
    deck_id: 'deck',
    format: 'emerald',
    name: 'A deck',
    primary_clan: 'crab',
    secondary_clan: null,
    description: null,
    version_number: '0.1',
    cards: {},
    card_pack_ids: null,
    published_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    owner_id: 'owner',
    ...fields,
  }
}

function deck(
  id: string,
  versions: DecklistWithExtraInfo[],
  valid: boolean | null = true
): UserDeck {
  return {
    id,
    owner_id: 'owner',
    forked_from: null,
    versions,
    latest_validation:
      valid === null ? null : { valid, errors: valid ? [] : ['Not enough provinces'] },
  }
}

const crabDeck = deck('crab', [
  version('crab-old', { name: 'Old name', created_at: '2026-01-01T00:00:00.000Z' }),
  version('crab-new', {
    name: 'Crab Walls',
    created_at: '2026-03-01T00:00:00.000Z',
    secondary_clan: 'lion',
    stronghold: card('kyuden-hida', 'Kyūden Hida', 'stronghold'),
    role: card('keeper-of-earth', 'Keeper of Earth', 'role'),
  }),
])
const craneDeck = deck(
  'crane',
  [
    version('crane-1', {
      name: 'Duelists',
      format: 'obsidian',
      primary_clan: 'crane',
      created_at: '2026-02-01T00:00:00.000Z',
      published_date: '2026-02-02T00:00:00.000Z',
    }),
  ],
  false
)
const emptyDeck = deck('empty', [], null)

function shown(filters: Partial<typeof NO_FILTERS>, ignoreFormat = false): string[] {
  return [crabDeck, craneDeck, emptyDeck]
    .filter((d) => matchesFilters(d, { ...NO_FILTERS, ...filters }, { ignoreFormat }))
    .map((d) => d.id)
}

test('the latest version is the newest one, whatever the order', (t) => {
  t.is(latestVersion(crabDeck)?.id, 'crab-new')
  t.is(latestVersion(emptyDeck), undefined)
})

test('without filters every deck is shown', (t) => {
  t.deepEqual(shown({}), ['crab', 'crane', 'empty'])
})

test('the search looks at the latest name, stronghold and role, ignoring case', (t) => {
  t.deepEqual(shown({ query: 'crab walls' }), ['crab'])
  t.deepEqual(shown({ query: 'kyūden' }), ['crab'])
  t.deepEqual(shown({ query: ' KEEPER ' }), ['crab'])
  t.deepEqual(shown({ query: 'old name' }), [])
})

test('the format filter uses the latest version, and can be left out for the counts', (t) => {
  t.deepEqual(shown({ format: 'obsidian' }), ['crane'])
  t.deepEqual(shown({ format: 'obsidian' }, true), ['crab', 'crane', 'empty'])
})

test('a clan matches the main clan, not the splash', (t) => {
  t.deepEqual(shown({ clans: ['lion'] }), [])
  t.deepEqual(shown({ clans: ['crane', 'crab'] }), ['crab', 'crane'])
})

test('hiding illegal decks keeps decks without a validation', (t) => {
  t.true(isIllegal(craneDeck))
  t.false(isIllegal(emptyDeck))
  t.deepEqual(shown({ hideIllegal: true }), ['crab', 'empty'])
})

test('only published: a deck with any published version', (t) => {
  t.deepEqual(shown({ publishedOnly: true }), ['crane'])
})

test('the active filters are counted, each clan and card on its own', (t) => {
  t.is(activeFilterCount(NO_FILTERS), 0)
  t.is(
    activeFilterCount({
      query: ' ',
      format: 'emerald',
      clans: ['crab', 'lion'],
      hideIllegal: true,
      publishedOnly: false,
      cards: ['hida-guardian'],
    }),
    5
  )
})

test('sorting by last edited puts decks without a version first', (t) => {
  const sorted = [craneDeck, crabDeck, emptyDeck].sort(compareDecks('edited')).map((d) => d.id)
  t.deepEqual(sorted, ['empty', 'crab', 'crane'])
})

test('sorting by name and by clan, then name', (t) => {
  const byName = [crabDeck, craneDeck].sort(compareDecks('name')).map((d) => d.id)
  t.deepEqual(byName, ['crab', 'crane'])
  const lionDeck = deck('lion', [version('lion-1', { name: 'A Lion', primary_clan: 'lion' })])
  const byClan = [lionDeck, craneDeck, crabDeck].sort(compareDecks('clan')).map((d) => d.id)
  t.deepEqual(byClan, ['crab', 'crane', 'lion'])
})
