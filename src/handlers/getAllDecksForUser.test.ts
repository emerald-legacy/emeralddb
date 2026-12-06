import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Decklist, User, UserDeck } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { makeCard, makeDeck, makeDecklist, makeFormat, sendRequest } from '../testUtils'
import { stubCardData } from '../stubCardData'
import { validateDeck } from './validators/deckValidator'
import * as getAllDecksForUser from './getAllDecksForUser'
import cardStore = require('../gateways/storage/private/card')
import deckStore = require('../gateways/storage/private/deck')
import decklistStore = require('../gateways/storage/private/decklist')
import userStore = require('../gateways/storage/private/user')

const user: User = { id: 'auth0|alice', public_id: 'public-alice', name: 'Alice', roles: [] }

function version(id: string, deckId: string, format: string, createdAt: string): Decklist {
  return makeDecklist({
    id,
    deck_id: deckId,
    format,
    name: 'A deck',
    version_number: '1.0',
    cards: { 'some-card': 3 },
    created_at: createdAt,
    owner_id: user.public_id,
  })
}

async function getDecks(versionsByDeck: Record<string, Decklist[]>): Promise<UserDeck[]> {
  stubCardData([makeCard({ id: 'some-card' })], [makeFormat({ id: 'emerald' })])
  cardStore.getCards = async () => []
  userStore.getOrInsertDBUser = async () => user
  deckStore.getDecksForOwner = async () =>
    Object.keys(versionsByDeck).map((id) => makeDeck({ id, owner_id: user.public_id }))
  decklistStore.getDecklist = async () => undefined
  decklistStore.getAllDecklistsForDeck = async (deckId) => versionsByDeck[deckId] ?? []

  const app = express()
  app.use((req, _res, next) => {
    req.auth = { iss: '', sub: user.id, aud: [], iat: 0, exp: 0, azp: '', scope: '' }
    next()
  })
  app.get('/users/me/decks', asyncHandler(getAllDecksForUser.handler))
  const response = await sendRequest(app, 'GET', '/users/me/decks')
  return response.body as UserDeck[]
}

test.serial("each deck carries its latest version's validation", async (t) => {
  const decks = await getDecks({
    deck: [
      version('old', 'deck', 'emerald', '2026-01-01T00:00:00.000Z'),
      version('new', 'deck', 'no-such-format', '2026-02-01T00:00:00.000Z'),
      version('older', 'deck', 'emerald', '2025-12-01T00:00:00.000Z'),
    ],
  })
  t.deepEqual(decks[0]?.latest_validation, { valid: false, errors: ['Illegal format supplied'] })
})

test.serial('the validation is the one the builder gets for that version', async (t) => {
  const decks = await getDecks({
    deck: [version('only', 'deck', 'emerald', '2026-01-01T00:00:00.000Z')],
  })
  const { valid, errors } = await validateDeck({ 'some-card': 3 }, 'emerald')
  t.deepEqual(decks[0]?.latest_validation, { valid, errors })
})

test.serial('a deck without versions has no validation', async (t) => {
  const decks = await getDecks({ empty: [] })
  t.is(decks[0]?.latest_validation, null)
})
