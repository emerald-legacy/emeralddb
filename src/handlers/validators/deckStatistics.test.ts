import test from 'ava'
import {
  EMERALD_RULES,
  makeCard,
  makeFormat,
  OBSIDIAN_RULES,
  SKIRMISH_RULES,
} from '../../testUtils'
import type { Card } from '@5rdb/api'
import { classifyDeck } from './classifyDeck'
import { deckStatistics } from './deckStatistics'

function card(overrides: Partial<Card> & Pick<Card, 'id'>) {
  return { ...makeCard({ faction: 'crab', ...overrides }), versions: [] }
}

const stronghold = card({
  id: 'stronghold',
  type: 'stronghold',
  side: 'province',
  influence_pool: 10,
})
const keeperRole = card({
  id: 'keeper-of-water',
  type: 'role',
  side: 'role',
  traits: ['keeper', 'water'],
  role_influence: 3,
})
const port = card({
  id: 'yatakabune-port',
  type: 'province',
  side: 'province',
  influence_modifier: 4,
})
const rally = card({ id: 'rally', type: 'holding', side: 'dynasty', text: 'Rally.' })
const conflict = card({ id: 'conflict', type: 'event', side: 'conflict' })
const allCards = [stronghold, keeperRole, port, rally, conflict]

const RULES = { emerald: EMERALD_RULES, skirmish: SKIRMISH_RULES, obsidian: OBSIDIAN_RULES }

function statsOf(cards: Record<string, number>, formatId: keyof typeof RULES) {
  return deckStatistics(
    classifyDeck(cards, allCards),
    makeFormat({ id: formatId, ...RULES[formatId] })
  )
}

test('classifyDeck leaves out unknown cards and sorts by type and side', (t) => {
  const deck = classifyDeck({ stronghold: 1, conflict: 3, unknown: 2 }, allCards)
  t.deepEqual(
    deck.allCards.map((c) => [c.id, c.quantity]),
    [
      ['stronghold', 1],
      ['conflict', 3],
    ]
  )
  t.deepEqual(
    deck.strongholds.map((c) => c.id),
    ['stronghold']
  )
  t.deepEqual(
    deck.conflictCards.map((c) => c.id),
    ['conflict']
  )
  t.deepEqual(deck.dynastyCards, [])
})

test("the role's influence and each copy's influence modifier add up", (t) => {
  const stats = statsOf({ stronghold: 1, 'keeper-of-water': 1, 'yatakabune-port': 2 }, 'emerald')
  t.is(stats.influence.maximum, 10 + 3 + 8)
  t.deepEqual(stats.roleElements, ['keeper', 'water'])
  t.false(stats.isSeeker)
})

test("the influence comes from the card's data, not its id", (t) => {
  const supportWithoutInfluence = card({ id: 'support-of-the-crab', type: 'role', side: 'role' })
  const stats = deckStatistics(
    classifyDeck({ stronghold: 1, 'support-of-the-crab': 1 }, [
      stronghold,
      supportWithoutInfluence,
    ]),
    makeFormat({ id: 'emerald', ...EMERALD_RULES })
  )
  t.is(stats.influence.maximum, 10)
})

test('Skirmish has 6 influence and decks of 30 to 35 cards', (t) => {
  const stats = statsOf({ stronghold: 1, rally: 2 }, 'skirmish')
  t.is(stats.influence.maximum, 6)
  t.deepEqual(stats.dynastyDeck, { size: 2, minimum: 30, maximum: 35 })
  t.deepEqual(stats.conflictDeck, { size: 0, minimum: 30, maximum: 35 })
})

test('Rally cards raise the maximum in Obsidian', (t) => {
  const stats = statsOf({ rally: 2 }, 'obsidian')
  t.is(stats.rallyCards, 2)
  t.deepEqual(stats.dynastyDeck, { size: 2, minimum: 42, maximum: 47 })
  t.deepEqual(stats.conflictDeck, { size: 0, minimum: 40, maximum: 47 })
})
