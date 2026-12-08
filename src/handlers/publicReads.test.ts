import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Card, CardType, Decklist, User } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { errorHandler } from '../middlewares/errorHandler'
import { makeCard, makeComment, makeDecklist, sendRequest } from '../testUtils'
import * as getDecklist from './getDecklist'
import * as getAllPublishedDecklists from './getAllPublishedDecklists'
import * as getAllCommentsForDecklist from './getAllCommentsForDecklist'
import cardStore = require('../gateways/storage/private/card')
import deckStore = require('../gateways/storage/private/deck')
import decklistStore = require('../gateways/storage/private/decklist')
import commentStore = require('../gateways/storage/private/decklist_comment')
import userStore = require('../gateways/storage/private/user')

// A user row holds the Auth0 id, so public reads must never load whole users
const alice: User = { id: 'auth0|alice', public_id: 'public-alice', name: 'Alice', roles: [] }
const bob: User = { id: 'auth0|bob', public_id: 'public-bob', name: 'Bob', roles: [] }

function decklist(id: string, owner: User): Decklist {
  return makeDecklist({
    id,
    deck_id: `deck-of-${id}`,
    format: 'emerald',
    name: id,
    version_number: '1.0',
    cards: { 'some-stronghold': 1 },
    created_at: '2026-01-01T00:00:00.000Z',
    published_date: '2026-01-02T00:00:00.000Z',
    owner_id: owner.public_id,
  })
}
const comment = makeComment({
  id: 'comment-1',
  decklist_id: 'list-a',
  author_id: bob.public_id,
  comment: 'Nice',
  created_at: '2026-01-03T00:00:00.000Z',
})

function stubStores() {
  const users = [alice, bob]
  const noWholeUsers = async (): Promise<never> => {
    throw new Error('public reads must not load whole users')
  }
  userStore.getUser = noWholeUsers
  userStore.getOrInsertDBUser = noWholeUsers
  userStore.getUserNames = async (publicIds) =>
    new Map(
      users
        .filter((user) => publicIds.includes(user.public_id))
        .map((user) => [user.public_id, user.name])
    )
  cardStore.getCards = async () => [makeCard({ id: 'some-stronghold', type: 'stronghold' })]
  decklistStore.getDecklist = async (id) =>
    id === 'list-a' ? decklist('list-a', alice) : undefined
  decklistStore.getPublishedDecklistSummaries = async () => [
    decklist('list-a', alice),
    decklist('list-b', bob),
  ]
  deckStore.getDeck = async () => undefined
  commentStore.getAllCommentsForDecklist = async () => [comment]
}

async function get(path: string) {
  const app = express()
  app.get('/decklists', asyncHandler(getAllPublishedDecklists.handler))
  app.get('/decklists/:decklistId', asyncHandler(getDecklist.handler))
  app.get('/decklists/:decklistId/comments', asyncHandler(getAllCommentsForDecklist.handler))
  app.use(errorHandler)
  const response = await sendRequest(app, 'GET', path)
  return { ...response, json: JSON.stringify(response.body) }
}

function assertNoAuth0Ids(t: import('ava').ExecutionContext, json: string) {
  t.false(json.includes('auth0|'), 'no Auth0 id')
  t.false(json.includes('user_id'), 'no user_id field')
}

test.serial('GET /decklists is a summary per decklist, without its cards', async (t) => {
  stubStores()
  const cardLookups: CardType[][] = []
  cardStore.getCardsOfTypes = async (cardIds, types) => {
    cardLookups.push(types)
    const keyCards: Pick<Card, 'id' | 'name' | 'type'>[] = [
      { id: 'some-stronghold', name: 'Some Stronghold', type: 'stronghold' },
      { id: 'some-role', name: 'Some Role', type: 'role' },
    ]
    return keyCards.filter((card) => cardIds.includes(card.id) && types.includes(card.type))
  }
  const withCards = (base: Decklist, cards: Decklist['cards']): Decklist => ({ ...base, cards })
  decklistStore.getPublishedDecklistSummaries = async () => [
    withCards(decklist('list-a', alice), { 'some-stronghold': 1, 'some-role': 1, other: 3 }),
    withCards(decklist('list-b', bob), { other: 3 }),
  ]

  const { status, body, json } = await get('/decklists')

  t.is(status, 200)
  assertNoAuth0Ids(t, json)
  t.deepEqual(body, [
    {
      id: 'list-a',
      name: 'list-a',
      version_number: '1.0',
      format: 'emerald',
      primary_clan: null,
      secondary_clan: null,
      published_date: '2026-01-02T00:00:00.000Z',
      username: 'Alice',
      stronghold: { id: 'some-stronghold', name: 'Some Stronghold' },
      role: { id: 'some-role', name: 'Some Role' },
    },
    {
      id: 'list-b',
      name: 'list-b',
      version_number: '1.0',
      format: 'emerald',
      primary_clan: null,
      secondary_clan: null,
      published_date: '2026-01-02T00:00:00.000Z',
      username: 'Bob',
    },
  ])
  t.deepEqual(cardLookups, [['stronghold', 'role']], 'one card query for all decklists')
})

test.serial('GET /decklists?cards= searches for each card once', async (t) => {
  stubStores()
  const searched: string[][] = []
  decklistStore.getPublishedDecklistSummaries = async (cardIds = []) => {
    searched.push(cardIds)
    return []
  }
  await get('/decklists')
  await get('/decklists?cards=a,b,a,')
  t.deepEqual(searched, [[], ['a', 'b']])
})

test.serial('GET /decklists with more than 10 cards is a 400', async (t) => {
  stubStores()
  const { status, body } = await get('/decklists?cards=a,b,c,d,e,f,g,h,i,j,k')
  t.is(status, 400)
  t.deepEqual(body, { message: 'Search for at most 10 cards.' })
})

test.serial('GET /decklists/:id names the owner', async (t) => {
  stubStores()
  const { status, body, json } = await get('/decklists/list-a')
  t.is(status, 200)
  assertNoAuth0Ids(t, json)
  t.like(body, { id: 'list-a', owner_id: 'public-alice', username: 'Alice' })
})

test.serial('GET /decklists/:id of an unknown decklist is a 404', async (t) => {
  stubStores()
  const { status, body } = await get('/decklists/no-such-list')
  t.is(status, 404)
  t.deepEqual(body, { message: 'The decklist does not exist' })
})

test.serial('GET /decklists/:id/comments names each author', async (t) => {
  stubStores()
  const { status, body, json } = await get('/decklists/list-a/comments')
  t.is(status, 200)
  assertNoAuth0Ids(t, json)
  t.like(body, [{ id: 'comment-1', author_id: 'public-bob', username: 'Bob' }])
})

test.serial('GET /decklists/:id/comments of an unknown decklist is a 404', async (t) => {
  stubStores()
  const { status, body } = await get('/decklists/no-such-list/comments')
  t.is(status, 404)
  t.deepEqual(body, { message: 'The decklist does not exist' })
})
