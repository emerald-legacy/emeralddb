import '../testEnv'
import test from 'ava'
import express, { Express } from 'express'
import type { CardInPack, Cycle, FormatInput, PackInput, Trait } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { makeCard, sendRequest } from '../testUtils'
import { validate } from '../middlewares/validator'
import { errorHandler } from '../middlewares/errorHandler'
import { handler as updateCardInPack, schema as updateCardInPackSchema } from './updateCardInPack'
import { handler as deleteCardInPack } from './deleteCardInPack'
import { handler as updatePack, schema as updatePackSchema } from './createPack'
import { handler as updateCycle, schema as updateCycleSchema } from './createCycle'
import { handler as updateFormat, schema as updateFormatSchema } from './insertOrUpdateFormat'
import { handler as updateTrait, schema as updateTraitSchema } from './updateTrait'
import { handler as deleteTrait } from './deleteTrait'
import cardStore = require('../gateways/storage/private/card')
import cardInPackStore = require('../gateways/storage/private/card_in_pack')
import cycleStore = require('../gateways/storage/private/cycle')
import formatStore = require('../gateways/storage/private/formats')
import packStore = require('../gateways/storage/private/pack')
import traitStore = require('../gateways/storage/private/trait')

function appWith(register: (app: Express) => void): Express {
  const app = express()
  app.use(express.json())
  register(app)
  app.use(errorHandler)
  return app
}

test.serial('a printing is saved and deleted by the ids in the path', async (t) => {
  const saved: CardInPack[] = []
  const deleted: string[][] = []
  cardInPackStore.insertOrUpdateCardInPack = async (cardInPack) => {
    saved.push(cardInPack)
    return cardInPack
  }
  cardInPackStore.deleteCardInPack = async (cardId, packId) => {
    deleted.push([cardId, packId])
  }
  cardStore.getCard = async (id) => makeCard({ id })
  packStore.getPack = async (id) => ({
    id,
    name: 'Core',
    position: 1,
    cycle_id: 'cycle',
    size: 0,
    rotated: false,
  })
  const app = appWith((app) => {
    app.put(
      '/cards/:cardId/printings/:packId',
      validate(updateCardInPackSchema),
      asyncHandler(updateCardInPack)
    )
    app.delete('/cards/:cardId/printings/:packId', asyncHandler(deleteCardInPack))
  })
  const response = await sendRequest(app, 'PUT', '/cards/card-a/printings/core', {
    flavor: '',
    quantity: 3,
    rotated: false,
  })
  t.is(response.status, 200)
  t.deepEqual(saved, [
    { card_id: 'card-a', pack_id: 'core', flavor: '', quantity: 3, rotated: false },
  ])

  const withIds = await sendRequest(app, 'PUT', '/cards/card-a/printings/core', {
    card_id: 'card-a',
    pack_id: 'core',
    rotated: false,
  })
  t.is(withIds.status, 400)

  const deleteResponse = await sendRequest(app, 'DELETE', '/cards/card-a/printings/core')
  t.is(deleteResponse.status, 204)
  t.deepEqual(deleted, [['card-a', 'core']])
})

test.serial('packs, cycles, formats and traits take their id from the path', async (t) => {
  const packs: PackInput[] = []
  packStore.insertOrUpdatePack = async (pack) => {
    packs.push(pack)
    return {
      id: pack.id,
      name: pack.name,
      position: pack.position,
      cycle_id: pack.cycle_id,
      rotated: false,
    }
  }
  packStore.getPack = async (id) => ({
    id,
    name: 'Core',
    position: 1,
    cycle_id: 'cycle',
    size: 0,
    rotated: false,
  })
  const cycles: Cycle[] = []
  cycleStore.insertOrUpdateCycle = async (cycle) => {
    const row = { ...cycle, rotated: false }
    cycles.push(row)
    return row
  }
  const formats: FormatInput[] = []
  formatStore.insertOrUpdateFormat = async (format) => {
    formats.push(format)
    return { id: format.id, name: format.name, supported: format.supported, position: 0 }
  }
  const traits: Trait[] = []
  traitStore.insertOrUpdateTrait = async (trait) => {
    traits.push(trait)
    return trait
  }

  const app = appWith((app) => {
    app.put('/packs/:id', validate(updatePackSchema), asyncHandler(updatePack))
    app.put('/cycles/:id', validate(updateCycleSchema), asyncHandler(updateCycle))
    app.put('/formats/:id', validate(updateFormatSchema), asyncHandler(updateFormat))
    app.put('/traits/:id', validate(updateTraitSchema), asyncHandler(updateTrait))
  })
  const bodies: [string, object][] = [
    ['/packs/core', { name: 'Core', position: 1, cycle_id: 'cycle' }],
    ['/cycles/cycle', { name: 'Cycle', position: 1, size: 6, publisher: 'emerald-legacy' }],
    ['/formats/emerald', { name: 'Emerald', supported: true, position: 0, maintainer: null }],
    ['/traits/water', { name: 'Water' }],
  ]
  for (const [path, body] of bodies) {
    t.is((await sendRequest(app, 'PUT', path, body)).status, 200, path)
  }
  t.deepEqual(
    [packs[0]?.id, cycles[0]?.id, formats[0]?.id, traits[0]?.id],
    ['core', 'cycle', 'emerald', 'water']
  )
  t.deepEqual(traits[0], { id: 'water', name: 'Water' })

  for (const [path, body] of bodies) {
    const response = await sendRequest(app, 'PUT', path, { ...body, id: 'other' })
    t.is(response.status, 400, `${path} rejects an id in the body`)
  }
  t.is(packs.length + cycles.length + formats.length + traits.length, 4)
})

test.serial('DELETE /traits/:id deletes the trait in the path', async (t) => {
  const deleted: string[] = []
  traitStore.deleteTrait = async (id) => {
    deleted.push(id)
  }
  const app = appWith((app) => app.delete('/traits/:id', asyncHandler(deleteTrait)))
  const response = await sendRequest(app, 'DELETE', '/traits/water')
  t.is(response.status, 204)
  t.deepEqual(deleted, ['water'])
})
