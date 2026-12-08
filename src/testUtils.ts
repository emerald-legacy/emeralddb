import type {
  Card,
  CardInPack,
  Clearable,
  Deck,
  Decklist,
  DecklistComment,
  Format,
  Pack,
} from '@5rdb/api'
import type { Express } from 'express'

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-id',
    name: 'Card Name',
    name_extra: null,
    faction: 'crab',
    side: 'dynasty',
    type: 'character',
    is_unique: false,
    role_restrictions: [],
    text: null,
    restricted_in: null,
    banned_in: null,
    allowed_clans: null,
    traits: null,
    cost: null,
    deck_limit: 3,
    influence_cost: null,
    elements: null,
    strength: null,
    glory: null,
    fate: null,
    honor: null,
    influence_pool: null,
    role_influence: null,
    influence_modifier: null,
    strength_bonus: null,
    military: null,
    political: null,
    military_bonus: null,
    political_bonus: null,
    ...overrides,
  }
}

export function makePrinting(
  printing: Pick<CardInPack, 'card_id' | 'pack_id'> & Partial<CardInPack>
): CardInPack {
  return {
    flavor: null,
    illustrator: null,
    image_url: null,
    position: null,
    quantity: null,
    rotated: false,
    ...printing,
  }
}

export function makePack(pack: Pick<Pack, 'id'> & Partial<Pack>): Pack {
  return {
    name: 'Core',
    position: 1,
    size: 0,
    released_at: null,
    publisher_id: null,
    cycle_id: 'cycle',
    rotated: false,
    ...pack,
  }
}

type FormatRules = Pick<
  Format,
  | 'deck_minimum'
  | 'deck_maximum'
  | 'max_copies'
  | 'card_types'
  | 'fixed_influence'
  | 'rally_raises_minimum'
  | 'rally_raises_maximum'
  | 'uses_rotation'
>

// The rules of the formats on production (migration 20261208000000)
export const STANDARD_RULES: FormatRules = {
  deck_minimum: 40,
  deck_maximum: 45,
  max_copies: 3,
  card_types: null,
  fixed_influence: null,
  rally_raises_minimum: false,
  rally_raises_maximum: false,
  uses_rotation: false,
}
export const EMERALD_RULES: FormatRules = {
  ...STANDARD_RULES,
  rally_raises_minimum: true,
  uses_rotation: true,
}
export const OBSIDIAN_RULES: FormatRules = {
  ...STANDARD_RULES,
  max_copies: 2,
  rally_raises_minimum: true,
  rally_raises_maximum: true,
}
export const SKIRMISH_RULES: FormatRules = {
  ...STANDARD_RULES,
  deck_minimum: 30,
  deck_maximum: 35,
  max_copies: 2,
  card_types: ['character', 'event', 'attachment', 'holding'],
  fixed_influence: 6,
}

export function makeFormat(format: Pick<Format, 'id'> & Partial<Format>): Format {
  return {
    name: format.id,
    legal_packs: null,
    supported: true,
    position: 1,
    maintainer: null,
    description: null,
    info_link: null,
    ...STANDARD_RULES,
    ...format,
  }
}

export function makeDeck(deck: Clearable<Deck>): Deck {
  return { forked_from: null, ...deck }
}

export function makeDecklist(
  decklist: Omit<Clearable<Decklist>, 'created_at'> & Partial<Decklist>
): Decklist {
  return {
    primary_clan: null,
    secondary_clan: null,
    description: null,
    card_pack_ids: null,
    published_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    ...decklist,
  }
}

export function makeComment(
  comment: Omit<Clearable<DecklistComment>, 'created_at'> & Partial<DecklistComment>
): DecklistComment {
  return {
    parent_comment_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    edited_at: null,
    ...comment,
  }
}

export interface TestResponse {
  status: number
  body: unknown
}

function parseBody(text: string): unknown {
  if (text === '') {
    return undefined
  }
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
