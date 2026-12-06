import test from 'ava'
import express from 'express'
import { publicCors } from './publicCors'

const OTHER_ORIGIN = 'https://jigoku.example'

async function request(method: string, path: string, headers: Record<string, string> = {}) {
  const app = express()
  app.use(publicCors)
  app.get('/api/cards', (_req, res) => {
    res.json([])
  })
  app.post('/api/decklists/validate', (_req, res) => {
    res.json({ valid: true })
  })
  app.put('/api/decks', (_req, res) => {
    res.json({})
  })
  const server = app.listen(0)
  try {
    const address = server.address()
    if (address === null || typeof address === 'string') {
      throw new Error('no TCP address')
    }
    const response = await fetch(`http://localhost:${address.port}${path}`, {
      method,
      headers: { Origin: OTHER_ORIGIN, ...headers },
    })
    return {
      status: response.status,
      allowOrigin: response.headers.get('access-control-allow-origin'),
    }
  } finally {
    server.close()
  }
}

function preflight(path: string, method: string) {
  return request('OPTIONS', path, {
    'Access-Control-Request-Method': method,
    'Access-Control-Request-Headers': 'content-type',
  })
}

test('other sites can read', async (t) => {
  const response = await request('GET', '/api/cards')
  t.is(response.status, 200)
  t.is(response.allowOrigin, '*')
})

test('other sites can validate decks (Jigoku)', async (t) => {
  t.is((await preflight('/api/decklists/validate', 'POST')).allowOrigin, '*')
  t.is((await request('POST', '/api/decklists/validate')).allowOrigin, '*')
})

test('other sites get no CORS headers for writes', async (t) => {
  t.is((await preflight('/api/decks', 'PUT')).allowOrigin, null)
  t.is((await request('PUT', '/api/decks')).allowOrigin, null)
})

test('other sites get no CORS headers for logged-in reads', async (t) => {
  const response = await request('OPTIONS', '/api/cards', {
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'authorization',
  })
  t.is(response.allowOrigin, null)
})
