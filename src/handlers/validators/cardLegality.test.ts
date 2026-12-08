import test from 'ava'
import type { CardWithVersions } from '@5rdb/api'
import {
  EMERALD_RULES,
  makeCard,
  makeFormat,
  makePrinting,
  OBSIDIAN_RULES,
  SKIRMISH_RULES,
} from '../../testUtils'
import { cardLegality, copyLimit } from './cardLegality'

const emerald = makeFormat({
  id: 'emerald',
  name: 'Emerald Legacy',
  legal_packs: ['core'],
  supported: true,
  position: 1,
  ...EMERALD_RULES,
})
const skirmish = makeFormat({ ...emerald, id: 'skirmish', name: 'Skirmish', ...SKIRMISH_RULES })
const obsidian = makeFormat({
  ...emerald,
  id: 'obsidian',
  name: 'Obsidian Heresy',
  ...OBSIDIAN_RULES,
})

function card(overrides: Partial<CardWithVersions> = {}): CardWithVersions {
  return {
    ...makeCard({ allowed_clans: ['crab', 'crane'] }),
    versions: [makePrinting({ card_id: 'card-id', pack_id: 'core', rotated: false })],
    ...overrides,
  }
}

const crabDeck = { clan: 'crab', roleElements: ['water'] }

test('a card in the pool is legal with three copies', (t) => {
  t.deepEqual(cardLegality(card(), emerald), { legal: true, copies: 3 })
})

test('Skirmish and Obsidian allow two copies, a lower deck_limit stays', (t) => {
  t.is(copyLimit({ deck_limit: 3 }, skirmish), 2)
  t.is(copyLimit({ deck_limit: 3 }, obsidian), 2)
  t.is(copyLimit({ deck_limit: 1 }, obsidian), 1)
  t.is(copyLimit({ deck_limit: 3 }, emerald), 3)
  t.like(cardLegality(card(), obsidian), { legal: true, copies: 2 })
})

test('restricted cards are legal and marked', (t) => {
  t.deepEqual(cardLegality(card({ restricted_in: ['emerald'] }), emerald), {
    legal: true,
    restricted: true,
    copies: 3,
  })
})

test('banned cards are not legal', (t) => {
  t.like(cardLegality(card({ banned_in: ['emerald'] }), emerald), {
    legal: false,
    reason: 'banned',
  })
})

test('a card without a printing in a legal pack is not in the card pool', (t) => {
  const outside = card({
    versions: [makePrinting({ card_id: 'card-id', pack_id: 'other', rotated: false })],
  })
  t.like(cardLegality(outside, emerald), { legal: false, reason: 'not_in_card_pool' })
})

test('rotated cards are out of Emerald Legacy only', (t) => {
  const rotated = card({
    versions: [makePrinting({ card_id: 'card-id', pack_id: 'core', rotated: true })],
  })
  t.like(cardLegality(rotated, emerald), { legal: false, reason: 'rotated' })
  t.like(cardLegality(rotated, obsidian), { legal: true })
})

test('Shadowlands and draft cards are in no format, other types not in Skirmish', (t) => {
  t.like(cardLegality(card({ faction: 'shadowlands' }), emerald), {
    reason: 'not_allowed_in_format',
  })
  t.like(cardLegality(card({ text: 'Draft format only.' }), emerald), {
    reason: 'not_allowed_in_format',
  })
  t.like(cardLegality(card({ type: 'province', side: 'province' }), skirmish), {
    reason: 'not_allowed_in_format',
  })
  t.like(cardLegality(card({ type: 'holding' }), skirmish), { legal: true })
})

test('for a deck, the card must be allowed in its clan', (t) => {
  t.like(cardLegality(card(), emerald, crabDeck), { legal: true })
  t.like(cardLegality(card({ allowed_clans: ['lion'] }), emerald, crabDeck), {
    legal: false,
    reason: 'clan',
  })
  t.like(cardLegality(card({ allowed_clans: ['lion'] }), emerald), { legal: true })
})

test("role restricted cards need the deck's role", (t) => {
  const forWater = card({ role_restrictions: ['water'] })
  t.like(cardLegality(forWater, emerald, crabDeck), { legal: true })
  t.like(cardLegality(forWater, emerald, { ...crabDeck, roleElements: ['fire'] }), {
    legal: false,
    reason: 'role',
  })
  t.like(cardLegality(forWater, emerald, { ...crabDeck, roleElements: [] }), { reason: 'role' })
  t.like(cardLegality(forWater, emerald), { legal: true })
})
