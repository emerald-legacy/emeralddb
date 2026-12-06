import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Clearable, Ruling } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { sendRequest } from '../testUtils'
import { validate } from '../middlewares/validator'
import { handler, schema } from './updateRuling'
import rulingStore = require('../gateways/storage/private/ruling')

const existing: Ruling = { id: 7, card_id: 'card-a', text: 'Old text', source: '', link: '' }

function update(rulingId: string, body: unknown) {
  const app = express()
  app.use(express.json())
  app.put('/rulings/:rulingId', validate(schema), asyncHandler(handler))
  return sendRequest(app, 'PUT', `/rulings/${rulingId}`, body)
}

function stubStore() {
  const written: Clearable<Ruling>[] = []
  rulingStore.getRuling = async (id) => (id === existing.id ? { ...existing } : undefined)
  rulingStore.insertOrUpdateRulingWithExistingId = async (ruling) => {
    written.push(ruling)
    return { source: null, link: null, ...ruling }
  }
  return written
}

const { id: _id, ...fields } = existing

test.serial('updates the ruling in the path', async (t) => {
  const written = stubStore()

  const response = await update('7', { ...fields, text: 'New text' })

  t.is(response.status, 200)
  t.like(response.body, { id: 7, text: 'New text' })
  t.is(written.length, 1)
})

test.serial('an unknown ruling id is a 404 and writes nothing (regression)', async (t) => {
  const written = stubStore()

  t.is((await update('8', fields)).status, 404)
  t.is((await update('not-a-number', fields)).status, 404)
  t.deepEqual(written, [])
})

test.serial('an id in the body is a 400 and writes nothing', async (t) => {
  const written = stubStore()

  const response = await update('7', existing)

  t.is(response.status, 400)
  t.deepEqual(written, [])
})
