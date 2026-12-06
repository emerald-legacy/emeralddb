import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Clearable, Deck, Decklist, DecklistComment, User } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import {
  makeCard,
  makeComment,
  makeDeck,
  makeDecklist,
  makeFormat,
  sendRequest,
} from '../testUtils'
import { validate } from '../middlewares/validator'
import { stubCardData } from '../stubCardData'
import { errorHandler } from '../middlewares/errorHandler'
import * as createDeck from './createDeck'
import * as createDecklist from './createDecklist'
import * as createDecklistComment from './createDecklistComment'
import * as deleteDeck from './deleteDeck'
import * as deleteDecklist from './deleteDecklist'
import * as deleteDecklistComment from './deleteDecklistComment'
import * as getAllDecksForUser from './getAllDecksForUser'
import * as publishDecklist from './publishDecklist'
import * as unpublishDecklist from './unpublishDecklist'
import * as updateDecklistComment from './updateDecklistComment'
import deckStore = require('../gateways/storage/private/deck')
import decklistStore = require('../gateways/storage/private/decklist')
import commentStore = require('../gateways/storage/private/decklist_comment')
import userStore = require('../gateways/storage/private/user')

// Owners are public_ids: the handlers must never compare them with the token's Auth0 id
const alice: User = { id: 'auth0|alice', public_id: 'public-alice', name: 'Alice', roles: [] }
const bob: User = { id: 'auth0|bob', public_id: 'public-bob', name: 'Bob', roles: [] }

const alicesDeck = makeDeck({ id: 'deck-a', owner_id: alice.public_id })
const alicesDecklist = makeDecklist({
  id: 'decklist-a',
  deck_id: alicesDeck.id,
  format: 'emerald',
  name: 'A deck',
  version_number: '1.0',
  cards: {},
  created_at: '2026-01-01T00:00:00.000Z',
  owner_id: alice.public_id,
})
const alicesComment = makeComment({
  id: 'comment-a',
  decklist_id: alicesDecklist.id,
  author_id: alice.public_id,
  comment: 'Hello',
  created_at: '2026-01-02T00:00:00.000Z',
})

interface Writes {
  decks: Omit<Deck, 'id'>[]
  decklists: Omit<Clearable<Decklist>, 'id' | 'created_at'>[]
  comments: Omit<Clearable<DecklistComment>, 'id' | 'created_at' | 'edited_at'>[]
  deleted: string[]
  changed: string[]
}

function stubStores(): Writes {
  const writes: Writes = { decks: [], decklists: [], comments: [], deleted: [], changed: [] }
  // Saving a version derives its clans from the cards
  stubCardData(
    [makeCard({ id: 'some-card' })],
    [makeFormat({ id: 'emerald', name: 'Emerald Legacy' })]
  )
  userStore.getOrInsertDBUser = async (id) => {
    const user = [alice, bob].find((candidate) => candidate.id === id)
    if (!user) {
      throw new Error(`unexpected user ${id}`)
    }
    return user
  }
  deckStore.getDeck = async (id) => (id === alicesDeck.id ? alicesDeck : undefined)
  deckStore.getDecksForOwner = async (ownerId) =>
    ownerId === alicesDeck.owner_id ? [alicesDeck] : []
  deckStore.insertDeckOnce = async (deck) => {
    writes.decks.push(deck)
    return { deck, inserted: true }
  }
  deckStore.deleteDeck = async (id) => {
    writes.deleted.push(id)
  }
  decklistStore.getDecklist = async (id) => (id === alicesDecklist.id ? alicesDecklist : undefined)
  decklistStore.getAllDecklistsForDeck = async () => []
  decklistStore.insertDecklist = async (decklist) => {
    writes.decklists.push(decklist)
    return makeDecklist({ ...decklist, id: 'decklist-new' })
  }
  decklistStore.insertDecklistOnce = async (decklist) => {
    writes.decklists.push(decklist)
    return { decklist: makeDecklist(decklist), inserted: true }
  }
  decklistStore.deleteDecklist = async (id) => {
    writes.deleted.push(id)
  }
  decklistStore.publishDecklist = async (id) => {
    writes.changed.push(id)
    return alicesDecklist
  }
  decklistStore.unpublishDecklist = async (id) => {
    writes.changed.push(id)
    return alicesDecklist
  }
  commentStore.getComment = async (id) => (id === alicesComment.id ? alicesComment : undefined)
  commentStore.insertComment = async (comment) => {
    writes.comments.push(comment)
    return makeComment({ ...comment, id: 'comment-new' })
  }
  commentStore.editComment = async (id) => {
    writes.changed.push(id)
    return alicesComment
  }
  commentStore.deleteComment = async (id) => {
    writes.deleted.push(id)
  }
  return writes
}

function requestAs(
  user: User,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown
) {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    req.auth = { iss: '', sub: user.id, aud: [], iat: 0, exp: 0, azp: '', scope: '' }
    next()
  })
  app.get('/users/me/decks', asyncHandler(getAllDecksForUser.handler))
  app.put('/decks/:deckId', validate(createDeck.schema), asyncHandler(createDeck.handler))
  app.delete('/decks/:deckId', asyncHandler(deleteDeck.handler))
  app.put(
    '/decklists/:decklistId',
    validate(createDecklist.schema),
    asyncHandler(createDecklist.handler)
  )
  app.delete('/decklists/:decklistId', asyncHandler(deleteDecklist.handler))
  app.post('/decklists/:decklistId/publish', asyncHandler(publishDecklist.handler))
  app.post('/decklists/:decklistId/unpublish', asyncHandler(unpublishDecklist.handler))
  app.post(
    '/decklists/:decklistId/comments',
    validate(createDecklistComment.schema),
    asyncHandler(createDecklistComment.handler)
  )
  app.put(
    '/comments/:id',
    validate(updateDecklistComment.schema),
    asyncHandler(updateDecklistComment.handler)
  )
  app.delete('/comments/:id', asyncHandler(deleteDecklistComment.handler))
  app.use(errorHandler)
  return sendRequest(app, method, path, body)
}

const newDeckId = '0b8f3c2e-7a41-4d6e-9c15-3e2a8f6b1d47'
const newVersionId = '5d2e9a17-c3f4-4b80-8e61-a7f0b4c92d35'
const newVersion = {
  deck_id: alicesDeck.id,
  format: 'emerald',
  name: 'A deck',
  version_number: '1.1',
  cards: { 'some-card': 3 },
  card_pack_ids: { 'some-card': 'core' },
}

test.serial('a new deck belongs to the logged-in user', async (t) => {
  const writes = stubStores()
  const response = await requestAs(bob, 'PUT', `/decks/${newDeckId}`, {})
  t.is(response.status, 200)
  t.deepEqual(
    writes.decks.map((deck) => deck.owner_id),
    [bob.public_id]
  )
  t.like(response.body, { owner_id: bob.public_id })
})

test.serial('a new version of an own deck belongs to its owner', async (t) => {
  const writes = stubStores()
  const response = await requestAs(alice, 'PUT', `/decklists/${newVersionId}`, newVersion)
  t.is(response.status, 200)
  t.is(writes.decklists.length, 1)
  t.is(writes.decklists[0].owner_id, alice.public_id)
})

test.serial('server-owned fields in the body are rejected and nothing is saved', async (t) => {
  const writes = stubStores()
  for (const serverOwned of [
    { owner_id: bob.public_id },
    { user_id: bob.id },
    { published_date: '2026-01-01T00:00:00.000Z' },
  ]) {
    const response = await requestAs(alice, 'PUT', `/decklists/${newVersionId}`, {
      ...newVersion,
      ...serverOwned,
    })
    t.is(response.status, 400, Object.keys(serverOwned)[0])
  }
  t.deepEqual(writes.decklists, [])
})

test.serial("adding a version to someone else's deck is a 403 (regression)", async (t) => {
  const writes = stubStores()
  const response = await requestAs(bob, 'PUT', `/decklists/${newVersionId}`, newVersion)
  t.is(response.status, 403)
  t.deepEqual(writes.decklists, [])
})

test.serial('adding a version to a deck that does not exist is a 404', async (t) => {
  const writes = stubStores()
  const response = await requestAs(alice, 'PUT', `/decklists/${newVersionId}`, {
    ...newVersion,
    deck_id: 'no-such-deck',
  })
  t.is(response.status, 404)
  t.deepEqual(writes.decklists, [])
})

test.serial('a new comment belongs to the logged-in user', async (t) => {
  const writes = stubStores()
  const response = await requestAs(bob, 'POST', `/decklists/${alicesDecklist.id}/comments`, {
    comment: 'Nice',
  })
  t.is(response.status, 200)
  t.deepEqual(
    writes.comments.map((comment) => comment.author_id),
    [bob.public_id]
  )
})

test.serial("the deck list contains the logged-in user's decks only", async (t) => {
  stubStores()
  const forAlice = await requestAs(alice, 'GET', '/users/me/decks')
  const forBob = await requestAs(bob, 'GET', '/users/me/decks')
  t.like(forAlice.body, [{ id: alicesDeck.id }])
  t.deepEqual(forBob.body, [])
})

const ownerOnly: {
  name: string
  method: 'POST' | 'PUT' | 'DELETE'
  path: string
  missingPath: string
  body?: unknown
  changes: 'deleted' | 'changed'
}[] = [
  {
    name: 'deleting a deck',
    method: 'DELETE',
    path: '/decks/deck-a',
    missingPath: '/decks/no-such-deck',
    changes: 'deleted',
  },
  {
    name: 'deleting a decklist',
    method: 'DELETE',
    path: '/decklists/decklist-a',
    missingPath: '/decklists/no-such-decklist',
    changes: 'deleted',
  },
  {
    name: 'unpublishing a decklist',
    method: 'POST',
    path: '/decklists/decklist-a/unpublish',
    missingPath: '/decklists/no-such-decklist/unpublish',
    changes: 'changed',
  },
  {
    name: 'editing a comment',
    method: 'PUT',
    path: '/comments/comment-a',
    missingPath: '/comments/no-such-comment',
    body: { comment: 'Changed' },
    changes: 'changed',
  },
  {
    name: 'deleting a comment',
    method: 'DELETE',
    path: '/comments/comment-a',
    missingPath: '/comments/no-such-comment',
    changes: 'deleted',
  },
]

function messageOf(body: unknown): unknown {
  return typeof body === 'object' && body !== null && 'message' in body ? body.message : undefined
}

for (const action of ownerOnly) {
  test.serial(`${action.name} works for the owner`, async (t) => {
    const writes = stubStores()
    const response = await requestAs(alice, action.method, action.path, action.body)
    t.is(response.status, 200)
    t.true(writes[action.changes].length > 0)
  })

  test.serial(`${action.name} is a 403 for anyone else`, async (t) => {
    const writes = stubStores()
    const response = await requestAs(bob, action.method, action.path, action.body)
    t.is(response.status, 403)
    t.regex(String(messageOf(response.body)), /^Only the (owner|author) can /)
    t.deepEqual(writes[action.changes], [])
  })

  test.serial(`${action.name} that does not exist is a 404 with a message`, async (t) => {
    const writes = stubStores()
    const response = await requestAs(alice, action.method, action.missingPath, action.body)
    t.is(response.status, 404)
    t.regex(String(messageOf(response.body)), /^The (deck|decklist|comment) does not exist$/)
    t.deepEqual(writes[action.changes], [])
  })
}

// Publishing an own deck validates it against the database, so only the rejection is tested
test.serial("publishing someone else's decklist is a 403", async (t) => {
  const writes = stubStores()
  const response = await requestAs(bob, 'POST', '/decklists/decklist-a/publish')
  t.is(response.status, 403)
  t.deepEqual(writes.changed, [])
})
