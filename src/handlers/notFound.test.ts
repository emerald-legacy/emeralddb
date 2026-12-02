import '../testEnv'
import test from 'ava'
import express from 'express'
import { asyncHandler } from '../utils/asyncHandler'
import { errorHandler } from '../middlewares/errorHandler'
import { makeCard, sendRequest } from '../testUtils'
import { validate } from '../middlewares/validator'
import * as deleteCard from './deleteCard'
import * as deleteRuling from './deleteRuling'
import * as exportPack from './exportPack'
import * as getCardDetails from './getCardDetails'
import * as importPack from './importPack'
import * as rotateCycle from './rotateCycle'
import * as rotatePack from './rotatePack'
import * as updateCard from './updateCard'
import * as updateCardInPack from './updateCardInPack'
import cardStore = require('../gateways/storage/private/card')
import cycleStore = require('../gateways/storage/private/cycle')
import packStore = require('../gateways/storage/private/pack')
import rulingStore = require('../gateways/storage/private/ruling')

function request(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) {
  cardStore.getCard = async (id) => (id === 'card-a' ? makeCard({ id }) : undefined)
  cycleStore.getCycle = async () => undefined
  packStore.getPack = async () => undefined
  rulingStore.getRuling = async () => undefined
  const app = express()
  app.use(express.json())
  app.get('/cards/:cardId', asyncHandler(getCardDetails.handler))
  app.get('/packs/export/:id', asyncHandler(exportPack.handler))
  app.put('/cards/:cardId', validate(updateCard.schema), asyncHandler(updateCard.handler))
  app.delete('/cards/:cardId', validate(deleteCard.schema), asyncHandler(deleteCard.handler))
  app.put(
    '/cards/:cardId/printings/:packId',
    validate(updateCardInPack.schema),
    asyncHandler(updateCardInPack.handler)
  )
  app.post('/packs/import', validate(importPack.schema), asyncHandler(importPack.handler))
  app.post('/packs/:id/rotate', asyncHandler(rotatePack.handler))
  app.post('/cycles/:id/rotate', asyncHandler(rotateCycle.handler))
  app.delete('/rulings/:rulingId', asyncHandler(deleteRuling.handler))
  app.use(errorHandler)
  return sendRequest(app, method, path, body)
}

const cases: [string, () => ReturnType<typeof request>, number, string][] = [
  [
    'an unknown card',
    () => request('GET', '/cards/no-card'),
    404,
    "Card with id no-card doesn't exist.",
  ],
  [
    'updating an unknown card',
    () => {
      const { id: _id, ...fields } = makeCard()
      return request('PUT', '/cards/no-card', fields)
    },
    404,
    "Card with id no-card doesn't exist.",
  ],
  [
    'deleting an unknown card',
    () => request('DELETE', '/cards/no-card'),
    404,
    "Card with id no-card doesn't exist.",
  ],
  [
    'a printing of an unknown card',
    () => request('PUT', '/cards/no-card/printings/core', { rotated: false }),
    404,
    "Card with id no-card doesn't exist.",
  ],
  [
    'a printing in an unknown pack',
    () => request('PUT', '/cards/card-a/printings/no-pack', { rotated: false }),
    404,
    "Pack with id no-pack doesn't exist.",
  ],
  [
    'exporting an unknown pack',
    () => request('GET', '/packs/export/no-pack'),
    404,
    "Pack no-pack doesn't exist.",
  ],
  [
    'rotating an unknown pack',
    () => request('POST', '/packs/no-pack/rotate'),
    404,
    "Pack no-pack doesn't exist.",
  ],
  [
    'rotating an unknown cycle',
    () => request('POST', '/cycles/no-cycle/rotate'),
    404,
    "Cycle no-cycle doesn't exist.",
  ],
  [
    'deleting an unknown ruling',
    () => request('DELETE', '/rulings/42'),
    404,
    "Ruling 42 doesn't exist.",
  ],
  [
    'deleting a ruling by a non-numeric id',
    () => request('DELETE', '/rulings/abc'),
    400,
    'The ruling id must be a number',
  ],
  [
    'importing a pack without a name',
    () => request('POST', '/packs/import', { pack: {}, cards: [], cardsInPack: [] }),
    400,
    'The pack has no name',
  ],
]

for (const [name, send, status, message] of cases) {
  test.serial(`${name} is a ${status} with a message`, async (t) => {
    const response = await send()
    t.is(response.status, status)
    t.deepEqual(response.body, { message })
  })
}
