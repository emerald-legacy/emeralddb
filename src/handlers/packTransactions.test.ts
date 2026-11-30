import '../testEnv'
import test from 'ava'
import express from 'express'
import type { CardInPack, Cycle, Format, Pack } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { makeCard, sendRequest } from '../testUtils'
import { fakeTransactions } from '../fakeTransactions'
import { validate } from '../middlewares/validator'
import * as importPack from './importPack'
import * as rotatePack from './rotatePack'
import * as rotateCycle from './rotateCycle'
// `import = require` keeps the module objects assignable, so the tests can stub their exports
import cardStore = require('../gateways/storage/private/card')
import cardInPackStore = require('../gateways/storage/private/card_in_pack')
import cycleStore = require('../gateways/storage/private/cycle')
import formatStore = require('../gateways/storage/private/formats')
import packStore = require('../gateways/storage/private/pack')
import traitStore = require('../gateways/storage/private/trait')

const isInTransaction = fakeTransactions()

const pack: Pack = {
  id: 'core',
  name: 'Core Set',
  cycle_id: 'cycle',
  position: 1,
  size: 1,
  rotated: false,
}
const cycle: Cycle = {
  id: 'cycle',
  name: 'Cycle',
  position: 1,
  size: 1,
  rotated: false,
  publisher: 'emerald-legacy',
}
const emerald: Format = {
  id: 'emerald',
  name: 'Emerald',
  legal_packs: ['core'],
  supported: true,
  position: 1,
}
const printing: CardInPack = { card_id: 'card-a', pack_id: 'core', quantity: 3, rotated: false }

/** Stubs every write and returns, per write, whether it ran in the transaction */
function recordWrites(): Record<string, boolean> {
  const writes: Record<string, boolean> = {}
  const record = (name: string) => {
    writes[name] = isInTransaction()
  }
  traitStore.insertOrUpdateTrait = async (trait) => {
    record('trait')
    return trait
  }
  cardStore.insertOrUpdateCard = async (card) => {
    record('card')
    return makeCard({ id: card.id })
  }
  cardInPackStore.insertOrUpdateCardInPack = async (cardInPack) => {
    record('printing')
    return cardInPack
  }
  packStore.insertOrUpdatePack = async () => {
    record('pack')
    return pack
  }
  formatStore.insertOrUpdateFormat = async () => {
    record('format')
    return emerald
  }
  cycleStore.insertOrUpdateCycle = async () => {
    record('cycle')
    return cycle
  }
  return writes
}

test.serial('a pack is imported in one transaction', async (t) => {
  const writes = recordWrites()
  const app = express()
  app.use(express.json())
  app.put('/packs/import', validate(importPack.schema), asyncHandler(importPack.handler))

  const response = await sendRequest(app, 'PUT', '/packs/import', {
    pack,
    cards: [makeCard({ id: 'card-a' })],
    cardsInPack: [printing],
    traits: [{ id: 'bushi', name: 'Bushi' }],
  })

  t.is(response.status, 200)
  t.deepEqual(writes, { trait: true, pack: true, card: true, printing: true })
})

test.serial('a pack is rotated in one transaction', async (t) => {
  const writes = recordWrites()
  packStore.getPack = async () => pack
  cardInPackStore.getAllCardsInPack = async () => [printing]
  formatStore.getAllFormats = async () => [emerald]
  const app = express()
  app.put('/packs/rotate/:id', asyncHandler(rotatePack.handler))

  const response = await sendRequest(app, 'PUT', '/packs/rotate/core')

  t.is(response.status, 200)
  t.deepEqual(writes, { printing: true, pack: true, format: true })
})

test.serial('a cycle is rotated in one transaction', async (t) => {
  const writes = recordWrites()
  cycleStore.getCycle = async () => cycle
  packStore.getAllPacks = async () => [pack]
  cardInPackStore.getAllCardsInPack = async () => [printing]
  const app = express()
  app.put('/cycles/rotate/:id', asyncHandler(rotateCycle.handler))

  const response = await sendRequest(app, 'PUT', '/cycles/rotate/cycle')

  t.is(response.status, 200)
  t.deepEqual(writes, { printing: true, pack: true, cycle: true })
})
