import '../testEnv'
import test from 'ava'
import express from 'express'
import type { CardInput } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { errorHandler } from '../middlewares/errorHandler'
import { makeCard, makeFormat, sendRequest } from '../testUtils'
import { fakeTransactions } from '../fakeTransactions'
import { handler } from './deleteFormat'
import cardStore = require('../gateways/storage/private/card')
import formatStore = require('../gateways/storage/private/formats')

const isInTransaction = fakeTransactions()

function app() {
  const app = express()
  app.delete('/formats/:id', asyncHandler(handler))
  app.use(errorHandler)
  return app
}

function stubStores() {
  const writes = { cards: [] as CardInput[], deleted: [] as string[], inTransaction: true }
  formatStore.getAllFormats = async () => [makeFormat({ id: 'emerald' }), makeFormat({ id: 'old' })]
  cardStore.getAllCards = async () => [
    makeCard({ id: 'banned', banned_in: ['old', 'emerald'], restricted_in: null }),
    makeCard({ id: 'restricted', banned_in: null, restricted_in: ['old'] }),
    makeCard({ id: 'untouched', banned_in: ['emerald'], restricted_in: [] }),
  ]
  cardStore.updateCard = async (card) => {
    writes.cards.push(card)
    writes.inTransaction &&= isInTransaction()
    return undefined
  }
  formatStore.deleteFormat = async (id) => {
    writes.deleted.push(id)
    writes.inTransaction &&= isInTransaction()
  }
  return writes
}

test.serial('the format goes, and with it its bans and restrictions', async (t) => {
  const writes = stubStores()
  const response = await sendRequest(app(), 'DELETE', '/formats/old')
  t.is(response.status, 204)
  t.deepEqual(writes.deleted, ['old'])
  t.deepEqual(
    writes.cards.map((card) => [card.id, card.banned_in, card.restricted_in]),
    [
      ['banned', ['emerald'], null],
      ['restricted', null, []],
    ]
  )
  t.true(writes.inTransaction)
})

test.serial('a format that does not exist is a 404', async (t) => {
  const writes = stubStores()
  const response = await sendRequest(app(), 'DELETE', '/formats/unknown')
  t.is(response.status, 404)
  t.deepEqual(writes.deleted, [])
  t.deepEqual(writes.cards, [])
})
