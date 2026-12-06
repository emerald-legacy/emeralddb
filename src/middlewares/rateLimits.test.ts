import test from 'ava'
import express from 'express'
import { sendRequest } from '../testUtils'
import { errorHandler } from './errorHandler'
import { rateLimits } from './rateLimits'

function app() {
  const server = express()
  server.use('/api', rateLimits({ reads: 2, validations: 1, writes: 1 }))
  server.get('/api/cards', (_req, res) => {
    res.json([])
  })
  server.post('/api/decklists/validate', (_req, res) => {
    res.json({ valid: true })
  })
  server.put('/api/decks', (_req, res) => {
    res.json({})
  })
  server.use('/api', errorHandler)
  return server
}

test('above the limit, a request is a JSON 429', async (t) => {
  const server = app()
  t.is((await sendRequest(server, 'GET', '/api/cards')).status, 200)
  t.is((await sendRequest(server, 'GET', '/api/cards')).status, 200)
  const response = await sendRequest(server, 'GET', '/api/cards')
  t.is(response.status, 429)
  t.deepEqual(response.body, { message: 'Too many requests, please try again in a minute' })
})

test('reads, validations and writes are limited separately', async (t) => {
  const server = app()
  t.is((await sendRequest(server, 'POST', '/api/decklists/validate')).status, 200)
  t.is((await sendRequest(server, 'POST', '/api/decklists/validate')).status, 429)
  t.is((await sendRequest(server, 'PUT', '/api/decks')).status, 200)
  t.is((await sendRequest(server, 'PUT', '/api/decks')).status, 429)
  t.is((await sendRequest(server, 'GET', '/api/cards')).status, 200)
})
