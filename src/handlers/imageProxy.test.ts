import '../testEnv'
import test from 'ava'
import express from 'express'
import { errorHandler } from '../middlewares/errorHandler'
import { sendRequest } from '../testUtils'
import * as imageProxy from './imageProxy'

function proxy(query: string) {
  const app = express()
  app.get('/image-proxy', imageProxy.handler)
  app.use(errorHandler)
  return sendRequest(app, 'GET', `/image-proxy${query}`)
}

// Only the checks before any request upstream; the proxying itself needs the network
const rejected: [string, string, number, string][] = [
  ['without a url', '', 400, 'Missing url parameter'],
  ['with an invalid url', '?url=not-a-url', 400, 'Invalid URL'],
  ['for another domain', '?url=https%3A%2F%2Fexample.com%2Fa.png', 403, 'Domain not allowed'],
]

for (const [name, query, status, message] of rejected) {
  test(`a request ${name} is a ${status} with a message`, async (t) => {
    const response = await proxy(query)
    t.is(response.status, status)
    t.deepEqual(response.body, { message })
  })
}
