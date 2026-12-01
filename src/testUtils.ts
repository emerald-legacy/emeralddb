import type { Card } from '@5rdb/api'
import type { Express } from 'express'

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-id',
    name: 'Card Name',
    faction: 'crab',
    side: 'dynasty',
    type: 'character',
    is_unique: false,
    role_restrictions: [],
    deck_limit: 3,
    ...overrides,
  }
}

export interface TestResponse {
  status: number
  body: unknown
}

function parseBody(text: string): unknown {
  if (text === '') return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function sendRequest(
  app: Express,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown
): Promise<TestResponse> {
  app.set('env', 'test') // keeps Express's default error handler from logging
  const server = app.listen(0)
  try {
    const address = server.address()
    if (address === null || typeof address === 'string') {
      throw new Error('Expected a TCP server address')
    }
    const response = await fetch(`http://localhost:${address.port}${path}`, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    return { status: response.status, body: parseBody(text) }
  } finally {
    server.close()
  }
}
