import test from 'ava'
import type { Cycle } from '@5rdb/api'
import { makePack, makePrinting } from '../testUtils'
import { isOwnablePack, makeCollection, maxQuantity, ownedCardCopies } from './collection'

const ffg: Cycle = {
  id: 'ffg',
  name: 'FFG',
  position: 1,
  size: 1,
  rotated: false,
  publisher: 'ffg',
}
const emerald: Cycle = { ...ffg, id: 'el', publisher: 'emerald-legacy' }
const now = new Date('2026-12-05T12:00:00Z')

test('FFG packs can always be owned', (t) => {
  t.true(isOwnablePack(makePack({ id: 'core', released_at: null }), ffg, now))
})

test('Emerald Legacy packs can be owned from their release date', (t) => {
  t.false(isOwnablePack(makePack({ id: 'el', released_at: null }), emerald, now))
  t.false(
    isOwnablePack(makePack({ id: 'el', released_at: '2026-12-06T00:00:00.000Z' }), emerald, now)
  )
  t.true(
    isOwnablePack(makePack({ id: 'el', released_at: '2026-12-05T00:00:00.000Z' }), emerald, now)
  )
  t.true(
    isOwnablePack(makePack({ id: 'el', released_at: '2024-01-01T00:00:00.000Z' }), emerald, now)
  )
})

test('only the FFG core set can be owned more than once', (t) => {
  t.is(maxQuantity('core'), 3)
  t.is(maxQuantity('emerald-core-set'), 1)
})

test('ownedCardCopies multiplies the printed copies by the owned packs', (t) => {
  const printings = [
    makePrinting({ card_id: 'neutral', pack_id: 'core', quantity: 2 }),
    makePrinting({ card_id: 'clan', pack_id: 'core', quantity: 1 }),
    makePrinting({ card_id: 'clan', pack_id: 'emerald-core-set', quantity: 1 }),
    makePrinting({ card_id: 'unknown-quantity', pack_id: 'tears', quantity: null }),
    makePrinting({ card_id: 'not-owned', pack_id: 'other', quantity: 3 }),
  ]
  t.deepEqual(ownedCardCopies([{ pack_id: 'core', quantity: 1 }], printings), {
    neutral: 2,
    clan: 1,
  })
  t.deepEqual(ownedCardCopies([{ pack_id: 'core', quantity: 2 }], printings), {
    neutral: 4,
    clan: 2,
  })
  t.deepEqual(
    ownedCardCopies(
      [
        { pack_id: 'core', quantity: 3 },
        { pack_id: 'emerald-core-set', quantity: 1 },
        { pack_id: 'tears', quantity: 1 },
      ],
      printings
    ),
    { neutral: 6, clan: 4, 'unknown-quantity': 1 }
  )
  t.deepEqual(ownedCardCopies([], printings), {})
})

test('makeCollection lists every ownable pack with what the player owns and has seen', (t) => {
  const collection = makeCollection(
    { user_id: 'player', updated_at: '2026-12-01T00:00:00.000Z', acknowledged_pack_ids: ['core'] },
    [makePack({ id: 'core' }), makePack({ id: 'new-pack' })],
    [{ pack_id: 'core', quantity: 2 }],
    [makePrinting({ card_id: 'card', pack_id: 'core', quantity: 1 })]
  )
  t.deepEqual(collection, {
    updated_at: '2026-12-01T00:00:00.000Z',
    packs: [
      { pack_id: 'core', quantity: 2, max_quantity: 3, is_new: false },
      { pack_id: 'new-pack', quantity: 0, max_quantity: 1, is_new: true },
    ],
    card_copies: { card: 2 },
  })
})

test('without a saved collection every pack is new', (t) => {
  const collection = makeCollection(undefined, [makePack({ id: 'core' })], [], [])
  t.is(collection.updated_at, null)
  t.deepEqual(collection.packs, [{ pack_id: 'core', quantity: 0, max_quantity: 3, is_new: true }])
})
