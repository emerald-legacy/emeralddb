import test from 'ava'
import type { Format, PublishedDecklistWithExtraInfo } from '@5rdb/api'
import { formatOptions, NO_FILTERS } from './deckListFilters'
import { comparePublishedDecks, matchesPublishedFilters } from './publishedDeckFilters'

function published(
  id: string,
  fields: Partial<PublishedDecklistWithExtraInfo> = {}
): PublishedDecklistWithExtraInfo {
  return {
    id,
    name: id,
    username: 'Someone',
    format: 'emerald',
    primary_clan: 'crab',
    secondary_clan: null,
    published_date: '2026-01-01T00:00:00.000Z',
    version_number: '1.0',
    ...fields,
  }
}

function format(id: string, position: number): Format {
  return {
    id,
    name: id.toUpperCase(),
    legal_packs: null,
    supported: true,
    position,
    maintainer: null,
    description: null,
    info_link: null,
    deck_minimum: 40,
    deck_maximum: 45,
    max_copies: 3,
    card_types: null,
    fixed_influence: null,
    rally_raises_minimum: false,
    rally_raises_maximum: false,
    uses_rotation: false,
  }
}

const walls = published('Walls', {
  stronghold: { id: 'kyuden-hida', name: 'Kyūden Hida' },
  role: { id: 'keeper-of-earth', name: 'Keeper of Earth' },
  published_date: '2026-03-01T00:00:00.000Z',
})
const duelists = published('Duelists', {
  username: 'Kakita Fan',
  format: 'obsidian',
  primary_clan: 'crane',
  secondary_clan: 'lion',
  published_date: '2026-02-01T00:00:00.000Z',
})
const decks = [walls, duelists]

function shown(filters: Partial<typeof NO_FILTERS>, ignoreFormat = false): string[] {
  return decks
    .filter((d) => matchesPublishedFilters(d, { ...NO_FILTERS, ...filters }, { ignoreFormat }))
    .map((d) => d.id)
}

test('the search looks at name, stronghold, role and creator', (t) => {
  t.deepEqual(shown({ query: 'walls' }), ['Walls'])
  t.deepEqual(shown({ query: 'kyūden' }), ['Walls'])
  t.deepEqual(shown({ query: 'keeper of earth' }), ['Walls'])
  t.deepEqual(shown({ query: 'kakita' }), ['Duelists'])
})

test('format and clan filters, a clan matching the main clan only', (t) => {
  t.deepEqual(shown({ format: 'obsidian' }), ['Duelists'])
  t.deepEqual(shown({ format: 'obsidian' }, true), ['Walls', 'Duelists'])
  t.deepEqual(shown({ clans: ['crane'] }), ['Duelists'])
  t.deepEqual(shown({ clans: ['lion'] }), [])
})

test('newest first, or by name, or by clan', (t) => {
  const ids = (sort: Parameters<typeof comparePublishedDecks>[0]) =>
    [duelists, walls].sort(comparePublishedDecks(sort)).map((d) => d.id)
  t.deepEqual(ids('published'), ['Walls', 'Duelists'])
  t.deepEqual(ids('name'), ['Duelists', 'Walls'])
  t.deepEqual(ids('clan'), ['Walls', 'Duelists'])
})

test('the format options: All, then the occurring formats in order, with counts', (t) => {
  const formats = [format('obsidian', 100), format('emerald', 1), format('skirmish', 50)]
  t.deepEqual(formatOptions(formats, ['obsidian', 'emerald'], ['emerald', 'emerald']), [
    { id: 'all', name: 'All', count: 2 },
    { id: 'emerald', name: 'EMERALD', count: 2 },
    { id: 'obsidian', name: 'OBSIDIAN', count: 0 },
  ])
})
