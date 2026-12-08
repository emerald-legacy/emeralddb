import test from 'ava'
import type { CardSide, CardType, Faction } from '@5rdb/api'
import { compareBinderOrder } from './binderOrder'

function card(
  id: string,
  fields: {
    faction?: Faction
    side?: CardSide
    type?: CardType
    cost?: string | null
    name?: string
  }
) {
  return {
    id,
    name: fields.name ?? id,
    faction: fields.faction ?? 'crab',
    side: fields.side ?? 'dynasty',
    type: fields.type ?? 'character',
    cost: fields.cost === undefined ? '1' : fields.cost,
  }
}

function sortedIds(cards: ReturnType<typeof card>[]): string[] {
  // Reversed, so a test can't pass by keeping the input order
  const reversed = [...cards].reverse()
  return reversed.sort(compareBinderOrder).map((c) => c.id)
}

test('clans in order, then neutral, then shadowlands, then roles and treaties', (t) => {
  t.deepEqual(
    sortedIds([
      card('crab', { faction: 'crab' }),
      card('crane', { faction: 'crane' }),
      card('unicorn', { faction: 'unicorn' }),
      card('neutral', { faction: 'neutral' }),
      card('shadowlands', { faction: 'shadowlands' }),
      card('role', { faction: 'neutral', side: 'role', type: 'role', cost: null }),
      card('treaty', { faction: 'neutral', side: 'treaty', type: 'treaty', cost: null }),
    ]),
    ['crab', 'crane', 'unicorn', 'neutral', 'shadowlands', 'role', 'treaty']
  )
})

test('categories within a faction in binder order', (t) => {
  t.deepEqual(
    sortedIds([
      card('stronghold', { side: 'province', type: 'stronghold', cost: null }),
      card('warlord', { side: 'province', type: 'warlord', cost: null }),
      card('province', { side: 'province', type: 'province', cost: null }),
      card('holding', { side: 'dynasty', type: 'holding' }),
      card('dynasty character', { side: 'dynasty', type: 'character' }),
      card('dynasty event', { side: 'dynasty', type: 'event' }),
      card('attachment', { side: 'conflict', type: 'attachment' }),
      card('conflict character', { side: 'conflict', type: 'character' }),
      card('conflict event', { side: 'conflict', type: 'event' }),
    ]),
    [
      'stronghold',
      'warlord',
      'province',
      'holding',
      'dynasty character',
      'dynasty event',
      'attachment',
      'conflict character',
      'conflict event',
    ]
  )
})

test('by cost within a category: numbers, then X, then none', (t) => {
  t.deepEqual(
    sortedIds([
      card('0', { cost: '0' }),
      card('2', { cost: '2' }),
      card('10', { cost: '10' }),
      card('X', { cost: 'X' }),
      card('empty', { cost: '' }),
      card('null', { cost: null }),
    ]).slice(0, 4),
    ['0', '2', '10', 'X']
  )
})

test('by name within a cost, then by id', (t) => {
  t.deepEqual(
    sortedIds([
      card('b-1', { name: 'Apple', cost: '2' }),
      card('a-1', { name: 'Banana', cost: '1' }),
      card('a-2', { name: 'Banana', cost: '2' }),
      card('a-3', { name: 'Apple', cost: '2' }),
    ]),
    ['a-1', 'a-3', 'b-1', 'a-2']
  )
})

test('cards without a cost sort by name', (t) => {
  t.deepEqual(
    sortedIds([
      card('b', { name: 'B', side: 'province', type: 'province', cost: null }),
      card('a', { name: 'A', side: 'province', type: 'province', cost: '' }),
    ]),
    ['a', 'b']
  )
})

test('factions missing from the list (Mantis) come after the listed ones', (t) => {
  t.deepEqual(
    sortedIds([
      card('mantis', { faction: 'mantis' }),
      card('shadowlands', { faction: 'shadowlands' }),
      card('event', { side: 'conflict', type: 'event' }),
    ]),
    ['event', 'shadowlands', 'mantis']
  )
})
