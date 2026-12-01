import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Decklist, User } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { makeCard, makeDeck, makeDecklist, makeFormat, sendRequest } from '../testUtils'
import { stubCardData } from '../stubCardData'
import { validate } from '../middlewares/validator'
import * as createDecklist from './createDecklist'
import deckStore = require('../gateways/storage/private/deck')
import decklistStore = require('../gateways/storage/private/decklist')
import userStore = require('../gateways/storage/private/user')

const alice: User = { id: 'auth0|alice', public_id: 'public-alice', name: 'Alice', roles: [] }
const firstDeck = makeDeck({ id: 'deck-1', owner_id: alice.public_id })
const secondDeck = makeDeck({ id: 'deck-2', owner_id: alice.public_id })
const versionId = '6f1c2a54-8d1e-4f5b-9a37-2c0e8b7d4a19'

const newVersion = {
  id: versionId,
  deck_id: firstDeck.id,
  format: 'emerald',
  name: 'A deck',
  version_number: '1.1',
  cards: { 'some-card': 3 },
  card_pack_ids: { 'some-card': 'core' },
}

function stubStores(): Map<string, Decklist> {
  const decklists = new Map<string, Decklist>()
  stubCardData(
    [makeCard({ id: 'some-card', faction: 'crane', side: 'dynasty', type: 'character' })],
    [makeFormat({ id: 'emerald', name: 'Emerald Legacy' })]
  )
  userStore.getOrInsertDBUser = async () => alice
  deckStore.getDeck = async (id) => [firstDeck, secondDeck].find((deck) => deck.id === id)
  decklistStore.insertDecklistOnce = async (decklist) => {
    const existing = decklists.get(decklist.id)
    if (existing) {
      return { decklist: existing, inserted: false }
    }
    const inserted = makeDecklist(decklist)
    decklists.set(decklist.id, inserted)
    return { decklist: inserted, inserted: true }
  }
  return decklists
}

function save({ id, ...body }: { id: string; [key: string]: unknown }) {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    req.auth = { iss: '', sub: alice.id, aud: [], iat: 0, exp: 0, azp: '', scope: '' }
    next()
  })
  app.put(
    '/decklists/:decklistId',
    validate(createDecklist.schema),
    asyncHandler(createDecklist.handler)
  )
  return sendRequest(app, 'PUT', `/decklists/${id}`, body)
}

test.serial('saving the same version twice adds it once and returns it both times', async (t) => {
  const decklists = stubStores()
  const first = await save(newVersion)
  const second = await save({ ...newVersion, name: 'Changed in between' })
  t.is(first.status, 200)
  t.is(second.status, 200)
  t.is(decklists.size, 1)
  t.deepEqual(second.body, first.body)
  t.like(second.body, { id: versionId, name: 'A deck' })
})

test.serial('an id that is already a version of another deck is a 409', async (t) => {
  const decklists = stubStores()
  await save(newVersion)
  const response = await save({ ...newVersion, deck_id: secondDeck.id })
  t.is(response.status, 409)
  t.is(decklists.size, 1)
  t.is(decklists.get(versionId)?.deck_id, firstDeck.id)
})

test.serial('an id that is not a UUID is rejected', async (t) => {
  const decklists = stubStores()
  const response = await save({ ...newVersion, id: 'my-own-id' })
  t.is(response.status, 400)
  t.is(decklists.size, 0)
})

test.serial('the server sets the clans from the cards', async (t) => {
  const decklists = stubStores()
  const response = await save(newVersion)
  t.is(response.status, 200)
  t.like(decklists.get(versionId), { primary_clan: 'crane', secondary_clan: '' })
})
