import test from 'ava'
import express from 'express'
import { sendRequest } from '../testUtils'
import { errorHandler } from './errorHandler'
import { jsonBody } from './jsonBody'

function app() {
  const server = express()
  server.use(jsonBody)
  server.put('/api/packs/import', (_req, res) => {
    res.json({ parsed: true })
  })
  server.put('/api/decks', (req, res) => {
    res.json(req.body)
  })
  server.use('/api', errorHandler)
  return server
}

// About 200 KB of JSON
const largeBody = {
  cards: Array.from({ length: 2000 }, (_, i) => ({ id: `card-${i}`, text: 'x'.repeat(80) })),
}

test('a small body is parsed', async (t) => {
  const response = await sendRequest(app(), 'PUT', '/api/decks', { name: 'Deck' })
  t.is(response.status, 200)
  t.deepEqual(response.body, { name: 'Deck' })
})

test('a large body is a JSON 413', async (t) => {
  const response = await sendRequest(app(), 'PUT', '/api/decks', largeBody)
  t.is(response.status, 413)
  t.like(response.body, { message: 'request entity too large' })
})

test('the pack import takes a large body', async (t) => {
  const response = await sendRequest(app(), 'PUT', '/api/packs/import', largeBody)
  t.is(response.status, 200)
  t.deepEqual(response.body, { parsed: true })
})
