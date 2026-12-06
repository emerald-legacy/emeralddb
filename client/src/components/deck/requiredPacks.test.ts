import test from 'ava'
import type { CardWithVersions } from '@5rdb/api'
import { makeCard, makePack, makePrinting } from '../../../../src/testUtils'
import { requiredPacks } from './requiredPacks'

function cardIn(id: string, ...packIds: string[]): CardWithVersions {
  return {
    ...makeCard({ id }),
    versions: packIds.map((packId) => makePrinting({ card_id: id, pack_id: packId })),
  }
}

const packs = [
  makePack({ id: 'core', name: 'Core Set' }),
  makePack({ id: 'reprint', name: 'Reprint Pack' }),
  makePack({ id: 'dominion', name: 'Dominion' }),
]
const cards = [cardIn('a', 'core', 'reprint'), cardIn('b', 'dominion')]
const firstPrinting = (card: CardWithVersions) => card.versions[0]?.pack_id

test('lists the chosen printings by name, without marks when there is no collection', (t) => {
  t.deepEqual(requiredPacks({ a: 3, b: 1 }, cards, packs, firstPrinting), [
    { pack: packs[0] },
    { pack: packs[2] },
  ])
})

test('marks each pack as owned or not', (t) => {
  const result = requiredPacks({ a: 3, b: 1 }, cards, packs, firstPrinting, new Set(['core']))
  t.deepEqual(
    result.map((r) => [r.pack.id, r.owned]),
    [
      ['core', true],
      ['dominion', false],
    ]
  )
})

test('counts a card towards an owned reprint instead of the chosen printing', (t) => {
  const result = requiredPacks({ a: 3 }, cards, packs, firstPrinting, new Set(['reprint']))
  t.deepEqual(
    result.map((r) => [r.pack.id, r.owned]),
    [['reprint', true]]
  )
})

test('keeps the chosen printing when both are owned', (t) => {
  const result = requiredPacks({ a: 3 }, cards, packs, firstPrinting, new Set(['core', 'reprint']))
  t.deepEqual(
    result.map((r) => r.pack.id),
    ['core']
  )
})

test('leaves out cards with no copies in the deck', (t) => {
  t.deepEqual(requiredPacks({ a: 0 }, cards, packs, firstPrinting), [])
})
