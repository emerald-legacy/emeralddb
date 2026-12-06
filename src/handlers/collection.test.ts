import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Cycle, User } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { errorHandler } from '../middlewares/errorHandler'
import { validate } from '../middlewares/validator'
import { makePack, makePrinting, sendRequest } from '../testUtils'
import { fakeTransactions } from '../fakeTransactions'
import type { OwnedPack } from '../typings/knexTables'
import * as acknowledgePacks from './acknowledgePacks'
import * as getCollection from './getCollection'
import * as updateCollection from './updateCollection'
import cardInPackStore = require('../gateways/storage/private/card_in_pack')
import collectionStore = require('../gateways/storage/private/collection')
import cycleStore = require('../gateways/storage/private/cycle')
import packStore = require('../gateways/storage/private/pack')
import userStore = require('../gateways/storage/private/user')

const isInTransaction = fakeTransactions()

const player: User = { id: 'auth0|player', public_id: 'public-player', name: 'Player', roles: [] }
const ffg: Cycle = {
  id: 'ffg',
  name: 'FFG',
  position: 1,
  size: 1,
  rotated: false,
  publisher: 'ffg',
}
const emerald: Cycle = { ...ffg, id: 'el', publisher: 'emerald-legacy' }
const packs = [
  makePack({ id: 'core', cycle_id: 'ffg' }),
  makePack({ id: 'tears', cycle_id: 'ffg' }),
  makePack({ id: 'el-released', cycle_id: 'el', released_at: '2024-01-01T00:00:00.000Z' }),
  makePack({ id: 'el-unreleased', cycle_id: 'el', released_at: null }),
]

interface Store {
  owned: OwnedPack[]
  acknowledged: string[]
  updatedAt: string | null
  writesInTransaction: boolean[]
}

function stubStore(): Store {
  const store: Store = { owned: [], acknowledged: [], updatedAt: null, writesInTransaction: [] }
  userStore.getOrInsertDBUser = async () => player
  packStore.getAllPacks = async () => packs
  cycleStore.getAllCycles = async () => [ffg, emerald]
  cardInPackStore.getCardsInPacks = async (packIds) =>
    [makePrinting({ card_id: 'neutral', pack_id: 'core', quantity: 2 })].filter((printing) =>
      packIds.includes(printing.pack_id)
    )
  collectionStore.getCollectionState = async (userId) => {
    if (userId !== player.public_id) {
      throw new Error(`Unexpected user ${userId}`)
    }
    return {
      user_id: userId,
      updated_at: store.updatedAt,
      acknowledged_pack_ids: store.acknowledged,
    }
  }
  collectionStore.getOwnedPacks = async () => store.owned
  collectionStore.replaceOwnedPacks = async (_userId, owned) => {
    store.writesInTransaction.push(isInTransaction())
    store.owned = owned
  }
  collectionStore.markCollectionSaved = async (_userId, savedAt) => {
    store.writesInTransaction.push(isInTransaction())
    store.updatedAt = savedAt.toISOString()
  }
  collectionStore.acknowledgePacks = async (_userId, packIds) => {
    store.writesInTransaction.push(isInTransaction())
    store.acknowledged = [...new Set([...store.acknowledged, ...packIds])]
  }
  return store
}

function send(method: 'GET' | 'PUT' | 'POST', path: string, body?: unknown) {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    req.auth = { iss: '', sub: player.id, aud: [], iat: 0, exp: 0, azp: '', scope: '' }
    next()
  })
  app.get('/collection', asyncHandler(getCollection.handler))
  app.put('/collection', validate(updateCollection.schema), asyncHandler(updateCollection.handler))
  app.post(
    '/collection/acknowledge',
    validate(acknowledgePacks.schema),
    asyncHandler(acknowledgePacks.handler)
  )
  app.use(errorHandler)
  return sendRequest(app, method, path, body)
}

test.serial('a new player gets every ownable pack as new and nothing owned', async (t) => {
  stubStore()
  const response = await send('GET', '/collection')
  t.is(response.status, 200)
  t.deepEqual(response.body, {
    updated_at: null,
    packs: [
      { pack_id: 'core', quantity: 0, max_quantity: 3, is_new: true },
      { pack_id: 'tears', quantity: 0, max_quantity: 1, is_new: true },
      { pack_id: 'el-released', quantity: 0, max_quantity: 1, is_new: true },
    ],
    card_copies: {},
  })
})

test.serial('saving replaces the owned packs and acknowledges every ownable pack', async (t) => {
  const store = stubStore()
  store.owned = [{ pack_id: 'tears', quantity: 1 }]
  const response = await send('PUT', '/collection', {
    packs: [{ pack_id: 'core', quantity: 2 }],
  })
  t.is(response.status, 200)
  t.deepEqual(store.owned, [{ pack_id: 'core', quantity: 2 }])
  t.deepEqual(store.acknowledged, ['core', 'tears', 'el-released'])
  t.deepEqual(store.writesInTransaction, [true, true, true])
  t.like(response.body, { card_copies: { neutral: 4 } })
  t.not((response.body as { updated_at: unknown }).updated_at, null)
})

test.serial(
  'saving rejects packs that cannot be owned and quantities above the limit',
  async (t) => {
    for (const pack of [
      { pack_id: 'tears', quantity: 2 },
      { pack_id: 'el-unreleased', quantity: 1 },
      { pack_id: 'unknown', quantity: 1 },
    ]) {
      const store = stubStore()
      const response = await send('PUT', '/collection', { packs: [pack] })
      t.is(response.status, 400, pack.pack_id)
      t.deepEqual(store.writesInTransaction, [], pack.pack_id)
    }
  }
)

test.serial('acknowledging adds the ownable ids and ignores the others', async (t) => {
  const store = stubStore()
  const response = await send('POST', '/collection/acknowledge', {
    pack_ids: ['el-released', 'el-unreleased', 'deleted'],
  })
  t.is(response.status, 200)
  t.deepEqual(store.acknowledged, ['el-released'])
  t.is(store.updatedAt, null)
})
