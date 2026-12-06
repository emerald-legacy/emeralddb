import test from 'ava'
import express from 'express'
import Joi from 'joi'
import { sendRequest } from '../testUtils'
import { asyncHandler } from '../utils/asyncHandler'
import { validate, ValidatedRequest } from './validator'

const querySchema = {
  query: Joi.object<{ page: number }>({ page: Joi.number().integer().required() }),
}

function getPage(query: string) {
  const app = express()
  app.get(
    '/items',
    validate(querySchema),
    asyncHandler(async (req: ValidatedRequest<typeof querySchema>) => ({
      page: req.query.page,
      type: typeof req.query.page,
    }))
  )
  return sendRequest(app, 'GET', `/items${query}`)
}

// Express 5 makes req.query a getter, so assigning it throws
test('validate replaces req.query with the validated, converted values', async (t) => {
  const result = await getPage('?page=2')
  t.is(result.status, 200)
  t.deepEqual(result.body, { page: 2, type: 'number' })
})

test('validate rejects an invalid query with 400', async (t) => {
  const result = await getPage('?page=abc')
  t.is(result.status, 400)
})

const bodySchema = { body: Joi.object<{ name?: string }>({ name: Joi.string() }) }

function post(body: string, contentType: string) {
  const app = express()
  app.use(express.json())
  app.post('/items', validate(bodySchema), (_req, res) => {
    res.json({ ok: true })
  })
  app.set('env', 'test')
  const server = app.listen(0)
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('no TCP address')
  }
  return fetch(`http://localhost:${address.port}/items`, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body,
  }).finally(() => server.close())
}

test('a body that is not JSON is a 400, even where every field is optional', async (t) => {
  t.is((await post('{}', 'application/json')).status, 200)
  t.is((await post('name=a', 'application/x-www-form-urlencoded')).status, 400)
  t.is((await post('{}', 'text/plain')).status, 400)
})
