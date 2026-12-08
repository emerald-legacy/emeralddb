import '../testEnv'
import test from 'ava'
import express from 'express'
import http from 'http'
import { AddressInfo } from 'net'
import { errorHandler } from '../middlewares/errorHandler'
import { sendRequest } from '../testUtils'
import * as imageProxy from './imageProxy'

function proxy(query: string, handler: express.RequestHandler = imageProxy.handler) {
  const app = express()
  app.get('/image-proxy', handler)
  app.use(errorHandler)
  return sendRequest(app, 'GET', `/image-proxy${query}`)
}

// A local stand-in for the image server
async function withUpstream(
  respond: http.RequestListener,
  run: (url: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(respond)
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  const { port } = server.address() as AddressInfo
  try {
    await run(`http://localhost:${port}/card.png`)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
}

// The error handler logs 5xx; expected here
async function withoutErrorLog(run: () => Promise<void>): Promise<void> {
  const original = console.error
  console.error = () => undefined
  try {
    await run()
  } finally {
    console.error = original
  }
}

const toLocalhost = imageProxy.imageProxy({ allowedDomains: ['localhost'], timeoutMs: 200 })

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

test('passes the image on, cacheable for a day', async (t) => {
  await withUpstream(
    (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.end('png bytes')
    },
    async (url) => {
      const app = express()
      app.get('/image-proxy', toLocalhost)
      app.set('env', 'test')
      const server = app.listen(0)
      try {
        const { port } = server.address() as AddressInfo
        const response = await fetch(
          `http://localhost:${port}/image-proxy?url=${encodeURIComponent(url)}`
        )
        t.is(response.status, 200)
        t.is(response.headers.get('content-type'), 'image/png')
        t.is(response.headers.get('cache-control'), 'public, max-age=86400')
        t.is(await response.text(), 'png bytes')
      } finally {
        server.close()
      }
    }
  )
})

test('an error of the image server keeps its status', async (t) => {
  await withUpstream(
    (_req, res) => {
      res.writeHead(404)
      res.end()
    },
    async (url) => {
      const response = await proxy(`?url=${encodeURIComponent(url)}`, toLocalhost)
      t.is(response.status, 404)
      t.deepEqual(response.body, { message: 'Upstream request failed' })
    }
  )
})

test.serial('an image server that does not answer is a 504 after the timeout', async (t) => {
  await withoutErrorLog(() =>
    withUpstream(
      () => {
        // Never answers
      },
      async (url) => {
        const started = Date.now()
        const response = await proxy(`?url=${encodeURIComponent(url)}`, toLocalhost)
        t.is(response.status, 504)
        t.true(Date.now() - started < 2000)
      }
    )
  )
})

test.serial('an unreachable image server is a 502', async (t) => {
  let closedPortUrl = ''
  await withUpstream(
    () => {},
    async (url) => {
      closedPortUrl = url
    }
  )
  await withoutErrorLog(async () => {
    const response = await proxy(`?url=${encodeURIComponent(closedPortUrl)}`, toLocalhost)
    t.is(response.status, 502)
  })
})

test('stops downloading when the browser goes away', async (t) => {
  // Longer than the test may take: the timeout mustn't be what ends the download
  const withoutTimeout = imageProxy.imageProxy({ allowedDomains: ['localhost'], timeoutMs: 60_000 })
  let upstreamClosed: () => void = () => {}
  const closed = new Promise<void>((resolve) => {
    upstreamClosed = resolve
  })
  await withUpstream(
    (req, res) => {
      req.socket.on('close', upstreamClosed)
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.write('first part, the rest never comes')
    },
    async (url) => {
      const app = express()
      app.get('/image-proxy', withoutTimeout)
      app.set('env', 'test')
      const server = app.listen(0)
      try {
        const { port } = server.address() as AddressInfo
        const abort = new AbortController()
        const response = await fetch(
          `http://localhost:${port}/image-proxy?url=${encodeURIComponent(url)}`,
          { signal: abort.signal }
        )
        t.is(response.status, 200)
        abort.abort()
        await closed
        t.pass()
      } finally {
        server.closeAllConnections()
        server.close()
      }
    }
  )
})
