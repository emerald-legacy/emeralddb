import '../testEnv'
import test from 'ava'
import express from 'express'
import type { CardInput } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { makeCard, sendRequest } from '../testUtils'
import { validate } from '../middlewares/validator'
import { errorHandler } from '../middlewares/errorHandler'
import * as updateCard from './updateCard'
import cardStore = require('../gateways/storage/private/card')
import traitStore = require('../gateways/storage/private/trait')
import formatStore = require('../gateways/storage/private/formats')

function stubStores(): string[] {
  const updated: string[] = []
  cardStore.getCard = async (id) =>
    ['card-a', 'card-b'].includes(id) ? makeCard({ id }) : undefined
  cardStore.updateCard = async (card: CardInput) => {
    updated.push(card.id)
    return makeCard({ id: card.id, name: card.name })
  }
  traitStore.getAllTraits = async () => []
  formatStore.getAllFormats = async () => []
  return updated
}

function update(urlId: string, changes: Partial<CardInput> = {}) {
  const app = express()
  app.use(express.json())
  app.put('/cards/:cardId', validate(updateCard.schema), asyncHandler(updateCard.handler))
  app.use(errorHandler)
  const { id: _id, ...card } = makeCard({ allowed_clans: ['crab'], glory: 1 })
  return sendRequest(app, 'PUT', `/cards/${urlId}`, { ...card, name: 'Changed', ...changes })
}

test.serial('the card in the URL is updated', async (t) => {
  const updated = stubStores()
  const response = await update('card-a')
  t.is(response.status, 200)
  t.deepEqual(updated, ['card-a'])
})

test.serial('an id in the body is a 400 and updates nothing (regression)', async (t) => {
  const updated = stubStores()
  const response = await update('card-a', { id: 'card-b' })
  t.is(response.status, 400)
  t.deepEqual(updated, [])
})

test.serial('validation errors are sent as a list of messages', async (t) => {
  const updated = stubStores()
  const response = await update('card-a', { traits: ['nope', 'gone'] })
  t.is(response.status, 400)
  t.deepEqual(response.body, {
    message: ["Unknown trait nope in field 'traits'", "Unknown trait gone in field 'traits'"],
  })
  t.deepEqual(updated, [])
})
