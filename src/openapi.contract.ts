import './contractEnv'
import test from 'ava'
import path from 'path'
import type { AddressInfo } from 'net'
import type { Server } from 'http'
import type { Express } from 'express'
import { createApp } from './app'
import { MAX_JSON_BODY_BYTES } from './middlewares/jsonBody'
import { db } from './gateways/storage/private/transaction'
import {
  documentedNullability,
  isSchema,
  operationOf,
  PropertyCoverage,
  requestBodySchema,
  requestErrors,
  requestExamples,
  responseSchema,
  schemaErrors,
  specOperations,
} from './testOpenApi'

// Filled by the migrations and only read by the API
const LOOKUP_TABLES = [
  'clans',
  'elements',
  'factions',
  'role_restrictions',
  'sides',
  'types',
  'user_roles',
]

async function rowsOf(query: PromiseLike<unknown>): Promise<Record<string, string>[]> {
  const rows = await query
  if (!Array.isArray(rows)) {
    throw new Error('the query returned no rows')
  }
  return rows
    .filter(isSchema)
    .map((row) =>
      Object.fromEntries(Object.entries(row).map(([key, value]) => [key, String(value)]))
    )
}

async function dataTables(): Promise<string[]> {
  const rows = await rowsOf(
    db()('information_schema.tables')
      .select('table_name')
      .where({ table_schema: 'public', table_type: 'BASE TABLE' })
      .andWhereNot('table_name', 'like', 'knex_%')
  )
  return rows.map((row) => row.table_name).filter((table) => !LOOKUP_TABLES.includes(table))
}

const EMPTY_CARD_COLUMNS = {
  name_extra: null,
  text: null,
  restricted_in: null,
  banned_in: null,
  allowed_clans: null,
  traits: null,
  cost: null,
  deck_limit: null,
  influence_cost: null,
  role_influence: null,
  influence_modifier: null,
  elements: null,
  strength: null,
  glory: null,
  fate: null,
  honor: null,
  influence_pool: null,
  strength_bonus: null,
  military: null,
  political: null,
  military_bonus: null,
  political_bonus: null,
  role_restrictions: [],
}

const ALICE = '11111111-1111-4111-8111-111111111111'
const BOB = '22222222-2222-4222-8222-222222222222'

function crabCard(id: string, side: string, type: string): object {
  return {
    ...EMPTY_CARD_COLUMNS,
    id,
    name: id,
    faction: 'crab',
    side,
    type,
    is_unique: false,
    text: 'A card.',
    traits: ['bushi'],
    restricted_in: [],
    banned_in: [],
    allowed_clans: ['crab'],
    elements: [],
    deck_limit: 3,
  }
}

function printing(cardId: string, packId: string): object {
  return {
    card_id: cardId,
    pack_id: packId,
    flavor: null,
    illustrator: 'F',
    image_url: `https://example.org/${cardId}.jpg`,
    position: '9',
    quantity: 3,
  }
}

const ELEMENTS = ['air', 'earth', 'fire', 'void', 'water']
const numbered = (prefix: string) =>
  Array.from({ length: 14 }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`)

// A legal Emerald deck: stronghold, role, five provinces with every element, 42 + 42 cards
const VALID_DECK: Record<string, number> = {
  'shiro-nishiyama': 1,
  'keeper-of-water': 1,
  ...Object.fromEntries(ELEMENTS.map((element) => [`province-${element}`, 1])),
  ...Object.fromEntries(numbered('dynasty').map((id) => [id, 3])),
  ...Object.fromEntries(numbered('conflict').map((id) => [id, 3])),
}

function validDeckCards(): object[] {
  return [
    ...ELEMENTS.map((element) => ({
      ...crabCard(`province-${element}`, 'province', 'province'),
      elements: [element],
      strength: '3',
      deck_limit: 1,
    })),
    ...numbered('dynasty').map((id) => ({
      ...crabCard(id, 'dynasty', 'character'),
      cost: '1',
      military: '1',
      political: '1',
      glory: 1,
    })),
    ...numbered('conflict').map((id) => crabCard(id, 'conflict', 'event')),
  ]
}

// Untyped on purpose: the table types have no null, the columns have
function insertRows(table: string, rows: object[]): Promise<unknown> {
  return db()(table).insert(rows)
}

// Shaped like the live data: every nullable column is null somewhere and set somewhere
async function seed(): Promise<void> {
  const tables = await dataTables()
  await db().raw(`TRUNCATE ${tables.map((table) => `"${table}"`).join(', ')} RESTART IDENTITY`)
  await insertRows('cycles', [
    { id: 'core', name: 'Core Set', position: 1, size: 1, publisher: 'ffg' },
    {
      id: 'el-cycle',
      name: 'Emerald Cycle',
      position: 2,
      size: 1,
      rotated: true,
      publisher: 'emerald-legacy',
    },
  ])
  await insertRows('packs', [
    {
      id: 'core',
      name: 'Core Set',
      position: 1,
      cycle_id: 'core',
      publisher_id: null,
      released_at: null,
    },
    {
      id: 'el-pack',
      name: 'Emerald Pack',
      position: 2,
      cycle_id: 'el-cycle',
      publisher_id: 'EL01',
      released_at: '2024-05-01',
      rotated: true,
    },
  ])
  await insertRows('traits', [
    { id: 'bushi', name: 'Bushi' },
    { id: 'castle', name: 'Castle' },
  ])
  await insertRows('cards', [
    {
      ...EMPTY_CARD_COLUMNS,
      id: 'shiro-nishiyama',
      name: 'Shiro Nishiyama',
      faction: 'crab',
      side: 'province',
      type: 'stronghold',
      is_unique: true,
      text: '<b>Action:</b> During a conflict, bow this stronghold.',
      traits: ['castle'],
      restricted_in: [],
      banned_in: [],
      allowed_clans: ['crab'],
      elements: [],
      role_restrictions: [],
      deck_limit: 1,
      fate: 7,
      honor: 11,
      influence_pool: 10,
      strength_bonus: '+3',
    },
    {
      ...EMPTY_CARD_COLUMNS,
      id: 'keeper-of-water',
      name: 'Keeper of Water',
      faction: 'neutral',
      side: 'role',
      type: 'role',
      is_unique: false,
      text: 'Your provinces gain the water element.',
      traits: ['keeper', 'water'],
      role_influence: 3,
      restricted_in: [],
      banned_in: [],
      allowed_clans: ['crab', 'crane'],
      elements: ['water'],
      role_restrictions: [],
      deck_limit: 1,
    },
    {
      ...EMPTY_CARD_COLUMNS,
      id: 'hida-guardian',
      name: 'Hida Guardian',
      name_extra: 'Experienced',
      faction: 'crab',
      side: 'dynasty',
      type: 'character',
      is_unique: false,
      text: 'Sincerity.',
      traits: ['bushi'],
      restricted_in: ['emerald'],
      banned_in: [],
      allowed_clans: ['crab'],
      elements: [],
      role_restrictions: ['keeper'],
      cost: '2',
      deck_limit: 3,
      influence_cost: 2,
      glory: 1,
      military: '2',
      political: '0',
      military_bonus: '+1',
      political_bonus: '-',
    },
    {
      ...EMPTY_CARD_COLUMNS,
      id: 'the-wall-of-nothing',
      name: 'The Wall of Nothing',
      faction: 'crab',
      side: 'province',
      type: 'province',
      is_unique: true,
      strength: '5',
      elements: ['earth'],
      banned_in: ['emerald'],
      restricted_in: [],
      allowed_clans: ['crab'],
      role_restrictions: [],
      deck_limit: 1,
      influence_modifier: 4,
    },
    {
      ...EMPTY_CARD_COLUMNS,
      id: 'blank-card',
      name: 'Blank Card',
      faction: 'neutral',
      side: 'conflict',
      type: 'event',
      is_unique: false,
    },
    // The other factions and card types, so every value of their enums occurs
    ...(
      [
        ['crane', 'conflict', 'attachment'],
        ['dragon', 'dynasty', 'holding'],
        ['lion', 'province', 'warlord'],
        ['mantis', 'conflict', 'event'],
        ['phoenix', 'conflict', 'event'],
        ['scorpion', 'conflict', 'event'],
        ['shadowlands', 'dynasty', 'character'],
        ['unicorn', 'conflict', 'event'],
      ] as const
    ).map(([faction, side, type]) => ({
      ...EMPTY_CARD_COLUMNS,
      id: `${faction}-${type}`,
      name: `${faction} ${type}`,
      faction,
      side,
      type,
      is_unique: false,
    })),
    // One card per reason a card can be illegal (with the stronghold, the banned province and
    // a crab card for clan=crane)
    { ...crabCard('rotated-card', 'conflict', 'event'), traits: [] },
    { ...crabCard('unprinted-card', 'conflict', 'event'), traits: [] },
    { ...crabCard('fire-card', 'conflict', 'event'), role_restrictions: ['fire'] },
    { ...crabCard('treaty-card', 'treaty', 'treaty'), allowed_clans: [] },
    ...validDeckCards(),
  ])
  await insertRows('cards_in_packs', [
    {
      card_id: 'shiro-nishiyama',
      pack_id: 'core',
      flavor: 'The wall stands.',
      illustrator: 'A',
      image_url: 'https://example.org/1.jpg',
      position: '1',
      quantity: 1,
    },
    {
      card_id: 'keeper-of-water',
      pack_id: 'core',
      flavor: null,
      illustrator: 'B',
      image_url: 'https://example.org/2.jpg',
      position: '2',
      quantity: 1,
    },
    {
      card_id: 'hida-guardian',
      pack_id: 'core',
      flavor: null,
      illustrator: 'C',
      image_url: 'https://example.org/3.jpg',
      position: '3',
      quantity: 3,
    },
    {
      card_id: 'hida-guardian',
      pack_id: 'el-pack',
      flavor: 'Again.',
      illustrator: 'D',
      image_url: 'https://example.org/4.jpg',
      position: '1',
      quantity: 3,
      rotated: true,
    },
    {
      card_id: 'the-wall-of-nothing',
      pack_id: 'core',
      flavor: null,
      illustrator: null,
      image_url: null,
      position: null,
      quantity: null,
    },
    {
      card_id: 'blank-card',
      pack_id: 'core',
      flavor: null,
      illustrator: 'E',
      image_url: 'https://example.org/5.jpg',
      position: '5',
      quantity: 3,
    },
    { ...printing('rotated-card', 'core'), rotated: true },
    printing('unprinted-card', 'el-pack'),
    printing('fire-card', 'core'),
    printing('treaty-card', 'core'),
    ...Object.keys(VALID_DECK)
      .filter((id) => !['shiro-nishiyama', 'keeper-of-water'].includes(id))
      .map((id) => printing(id, 'core')),
  ])
  await insertRows('formats', [
    {
      id: 'emerald',
      name: 'Emerald Legacy',
      legal_packs: ['core'],
      supported: true,
      position: 1,
      maintainer: 'Emerald Legacy',
      description: 'The main format',
      info_link: 'https://emeraldlegacy.org',
      deck_minimum: 40,
      deck_maximum: 45,
      max_copies: 3,
      card_types: null,
      fixed_influence: null,
      rally_raises_minimum: true,
      rally_raises_maximum: false,
      uses_rotation: true,
    },
    {
      id: 'skirmish',
      name: 'Skirmish',
      legal_packs: null,
      supported: false,
      position: 2,
      maintainer: null,
      description: null,
      info_link: null,
      deck_minimum: 30,
      deck_maximum: 35,
      max_copies: 2,
      card_types: ['character', 'event', 'attachment', 'holding'],
      fixed_influence: 6,
      rally_raises_minimum: false,
      rally_raises_maximum: false,
      uses_rotation: false,
    },
    {
      id: 'obsidian',
      name: 'Obsidian',
      legal_packs: ['core'],
      supported: true,
      position: 3,
      maintainer: null,
      description: null,
      info_link: null,
      deck_minimum: 40,
      deck_maximum: 45,
      max_copies: 2,
      card_types: null,
      fixed_influence: null,
      rally_raises_minimum: true,
      rally_raises_maximum: true,
      uses_rotation: false,
    },
  ])
  await insertRows('rulings', [
    {
      card_id: 'hida-guardian',
      text: 'Counts as a Bushi.',
      source: 'FAQ 1.0',
      link: 'https://example.org/faq',
    },
    { card_id: 'hida-guardian', text: 'Unsourced.', source: null, link: null },
  ])
  await insertRows('users', [
    { id: 'auth0|alice', public_id: ALICE, name: 'Alice', roles: [] },
    { id: 'auth0|bob', public_id: BOB, name: null, roles: null },
  ])
  await insertRows('decks', [
    { id: 'deck-a', owner_id: ALICE, forked_from: null },
    { id: 'deck-b', owner_id: BOB, forked_from: 'list-a' },
    { id: 'deck-without-versions', owner_id: ALICE, forked_from: null },
  ])
  await insertRows('decklists', [
    {
      id: 'list-a',
      deck_id: 'deck-a',
      format: 'emerald',
      name: 'Crab Walls',
      primary_clan: 'crab',
      secondary_clan: '',
      description: 'Hold the line.',
      version_number: '1.0',
      cards: JSON.stringify({ 'shiro-nishiyama': 1, 'keeper-of-water': 1, 'hida-guardian': 3 }),
      card_pack_ids: JSON.stringify({ 'hida-guardian': 'core' }),
      published_date: new Date('2026-01-02T10:00:00Z'),
      created_at: new Date('2026-01-01T10:00:00Z'),
      owner_id: ALICE,
    },
    {
      id: 'list-b',
      deck_id: 'deck-b',
      format: 'emerald',
      name: 'Copy',
      primary_clan: null,
      secondary_clan: null,
      description: null,
      version_number: '0.1',
      cards: JSON.stringify({ 'blank-card': 3 }),
      card_pack_ids: null,
      published_date: new Date('2026-01-03T10:00:00Z'),
      created_at: new Date('2026-01-03T09:00:00Z'),
      owner_id: BOB,
    },
    {
      id: 'list-c',
      deck_id: 'deck-b',
      format: 'emerald',
      name: 'Copy',
      primary_clan: 'crab',
      secondary_clan: 'crane',
      description: '',
      version_number: '0.2',
      cards: JSON.stringify({ 'shiro-nishiyama': 1 }),
      card_pack_ids: JSON.stringify({}),
      published_date: null,
      created_at: new Date('2026-01-04T09:00:00Z'),
      owner_id: BOB,
    },
  ])
  await insertRows('decklist_comments', [
    {
      id: 'comment-1',
      decklist_id: 'list-a',
      author_id: BOB,
      comment: 'Nice',
      parent_comment_id: null,
      created_at: new Date('2026-01-05T10:00:00Z'),
      edited_at: null,
    },
    {
      id: 'comment-2',
      decklist_id: 'list-a',
      author_id: ALICE,
      comment: 'Thanks',
      parent_comment_id: 'comment-1',
      created_at: new Date('2026-01-05T11:00:00Z'),
      edited_at: new Date('2026-01-05T12:00:00Z'),
    },
  ])
}

interface Response {
  status: number
  headers: Headers
  body: unknown
}

interface Request {
  method: 'GET' | 'POST' | 'OPTIONS'
  path: string
  body?: string
  headers?: Record<string, string>
}

let baseUrl = ''
let limitedUrl = ''
const servers: Server[] = []

function listen(app: Express): string {
  const server = app.listen(0)
  servers.push(server)
  return `http://localhost:${(server.address() as AddressInfo).port}/api`
}

test.before(async () => {
  await db().migrate.latest({ directory: path.resolve(__dirname, '..', '..', 'migrations') })
  await seed()
  baseUrl = listen(createApp())
  limitedUrl = listen(createApp({ reads: 1, validations: 1, writes: 1 }))
})

test.after.always(async () => {
  await Promise.all(servers.map((server) => new Promise((done) => server.close(done))))
  await db().destroy()
})

async function send(request: Request, url = baseUrl): Promise<Response> {
  const response = await fetch(url + request.path, {
    method: request.method,
    headers: { Origin: 'https://another-site.example', ...request.headers },
    body: request.body,
  })
  const text = await response.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {
    // the schema check reports a body that isn't JSON
  }
  return { status: response.status, headers: response.headers, body }
}

const json = (body: unknown) => ({
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
})

const coverage = new PropertyCoverage()
const tested = new Set<string>()

async function check(
  t: import('ava').ExecutionContext,
  request: Request,
  status: number,
  url = baseUrl
): Promise<void> {
  const [name, operation] = operationOf(request.method, request.path)
  const response = await send(request, url)
  t.is(response.status, status, `${name}: ${JSON.stringify(response.body).slice(0, 300)}`)
  t.regex(response.headers.get('content-type') ?? '', /^application\/json/, 'JSON')
  t.is(response.headers.get('access-control-allow-origin'), '*', 'CORS for other sites')
  t.truthy(response.headers.get('ratelimit-policy'), 'rate limit headers')
  if (request.method === 'GET') {
    const cached = status < 400 && !request.path.startsWith('/packs/export/')
    t.is(
      response.headers.get('cache-control'),
      cached ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store'
    )
  }
  const schema = responseSchema(operation, status)
  t.is(schemaErrors(schema, response.body), '', `${name} ${status}`)
  coverage.record(schema, response.body, `${name} ${status}`)
  tested.add(`${name} ${status}`)
}

const reads: [path: string, status: number][] = [
  ['/cards', 200],
  ['/cards/hida-guardian', 200],
  ['/cards/blank-card', 200],
  ['/cards/no-such-card', 404],
  ['/cards/hida-guardian/legality', 200],
  ['/cards/treaty-card/legality', 200],
  ['/cards/no-such-card/legality', 404],
  ['/packs', 200],
  ['/packs/export/core', 200],
  ['/packs/export/el-pack', 200],
  ['/packs/export/no-such-pack', 404],
  ['/formats', 200],
  ['/formats/emerald/legality', 200],
  ['/formats/skirmish/legality', 200],
  ['/formats/emerald/legality?clan=crane', 200],
  ['/formats/emerald/legality?clan=', 200],
  ['/formats/emerald/legality?role=keeper-of-water', 200],
  ['/formats/emerald/legality?clan=crab&role=keeper-of-water', 200],
  ['/formats/emerald/legality?role=hida-guardian', 400],
  ['/formats/emerald/legality?role=no-such-card', 400],
  ['/formats/emerald/legality?unknown=1', 400],
  ['/formats/no-such-format/legality', 404],
  ['/cycles', 200],
  ['/traits', 200],
  ['/rulings', 200],
  ['/decks/deck-a', 200],
  ['/decks/deck-b', 200],
  ['/decks/no-such-deck', 404],
  ['/decklists', 200],
  ['/decklists?cards=hida-guardian', 200],
  ['/decklists?cards=hida-guardian,shiro-nishiyama', 200],
  ['/decklists?cards=', 200],
  ['/decklists?cards=a,b,c,d,e,f,g,h,i,j,k', 400],
  ['/decklists?unknown=1', 400],
  ['/decklists/list-a', 200],
  ['/decklists/list-c', 200],
  ['/decklists/deck-b', 200],
  ['/decklists/deck-without-versions', 404],
  ['/decklists/no-such-decklist', 404],
  ['/decklists/list-a/comments', 200],
  ['/decklists/list-b/comments', 200],
  ['/decklists/no-such-decklist/comments', 404],
]

for (const [requestPath, status] of reads) {
  test.serial(`GET ${requestPath} answers ${status} as documented`, async (t) => {
    await check(t, { method: 'GET', path: requestPath }, status)
  })
}

const [, validate] = operationOf('POST', '/decklists/validate')
const validateBody = requestBodySchema(validate)
const cardsSchema = isSchema(validateBody?.properties) ? validateBody.properties.cards : undefined
if (!validateBody || !isSchema(cardsSchema) || !isSchema(cardsSchema.additionalProperties)) {
  throw new Error('POST /decklists/validate documents no card quantities')
}
const maxCards = Number(cardsSchema.maxProperties)
const minCopies = Number(cardsSchema.additionalProperties.minimum)
const maxCopies = Number(cardsSchema.additionalProperties.maximum)

test.serial('the documented card limits are integers', (t) => {
  t.true([maxCards, minCopies, maxCopies].every(Number.isInteger))
})

function cardsOf(count: number, copies: unknown, idLength = 8): Record<string, unknown> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => [String(i).padStart(idLength, 'c'), copies])
  )
}

// A valid body of exactly `bytes` bytes: as many cards as allowed, with long ids
function bodyOfSize(bytes: number): Record<string, unknown> {
  const base = JSON.stringify({ format: 'emerald', cards: cardsOf(maxCards, 1, 1) }).length
  const idLength = 1 + Math.floor((bytes - base) / maxCards)
  const body = { format: 'emerald', cards: cardsOf(maxCards, 1, idLength) }
  const missing = bytes - JSON.stringify(body).length
  return { ...body, format: 'emerald' + ' '.repeat(missing) }
}

// The expected status follows from the documented request schema
const validations: [label: string, body: unknown][] = [
  ...requestExamples(validate).map((example, i): [string, unknown] => [
    `example ${i + 1}`,
    example,
  ]),
  ['a legal deck', { format: 'emerald', cards: VALID_DECK }],
  ['an unknown format', { format: 'no-such-format', cards: {} }],
  [`${maxCards} different cards`, { format: 'emerald', cards: cardsOf(maxCards, 1) }],
  [`${maxCards + 1} different cards`, { format: 'emerald', cards: cardsOf(maxCards + 1, 1) }],
  [
    `${minCopies} and ${maxCopies} copies`,
    { format: 'emerald', cards: { a: minCopies, b: maxCopies } },
  ],
  [`${minCopies - 1} copies`, { format: 'emerald', cards: { a: minCopies - 1 } }],
  [`${maxCopies + 1} copies`, { format: 'emerald', cards: { a: maxCopies + 1 } }],
  ['a quantity as a string', { format: 'emerald', cards: { a: '3' } }],
  ['a fractional quantity', { format: 'emerald', cards: { a: 1.5 } }],
  ['a null quantity', { format: 'emerald', cards: { a: null } }],
  ['a number as format', { format: 3, cards: {} }],
  ['no format', { cards: {} }],
  ['no cards', { format: 'emerald' }],
  ['an unknown field', { format: 'emerald', cards: {}, extra: true }],
  [`a body of exactly ${MAX_JSON_BODY_BYTES} bytes`, bodyOfSize(MAX_JSON_BODY_BYTES)],
]

for (const [label, body] of validations) {
  const status = requestErrors(validateBody, body) === '' ? 200 : 400
  test.serial(`POST /decklists/validate with ${label} answers ${status}`, async (t) => {
    await check(t, { method: 'POST', path: '/decklists/validate', ...json(body) }, status)
  })
}

const malformed: [label: string, status: number, request: Omit<Request, 'method' | 'path'>][] = [
  ['invalid JSON', 400, { body: '{"format":', headers: { 'Content-Type': 'application/json' } }],
  ['no body', 400, {}],
  ['a text body', 400, { body: '{}', headers: { 'Content-Type': 'text/plain' } }],
  [
    'a form',
    400,
    { body: 'format=emerald', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
  ],
  [`a body of ${MAX_JSON_BODY_BYTES + 1} bytes`, 413, json(bodyOfSize(MAX_JSON_BODY_BYTES + 1))],
]

for (const [label, status, request] of malformed) {
  test.serial(`POST /decklists/validate with ${label} answers ${status}`, async (t) => {
    await check(t, { method: 'POST', path: '/decklists/validate', ...request }, status)
  })
}

test.serial('the body sizes above are what they claim', (t) => {
  t.is(JSON.stringify(bodyOfSize(MAX_JSON_BODY_BYTES)).length, MAX_JSON_BODY_BYTES)
  t.is(JSON.stringify(bodyOfSize(MAX_JSON_BODY_BYTES + 1)).length, MAX_JSON_BODY_BYTES + 1)
})

test.serial('above the rate limit, every operation answers 429 as documented', async (t) => {
  const validation: Request = {
    method: 'POST',
    path: '/decklists/validate',
    ...json({ format: 'emerald', cards: {} }),
  }
  // Reads share one limit, so after the first one every read is over it
  t.is((await send({ method: 'GET', path: '/formats' }, limitedUrl)).status, 200)
  t.is((await send(validation, limitedUrl)).status, 200)
  const oneReadPerOperation = new Map(
    reads
      .filter(([, status]) => status === 200)
      .map(([requestPath]) => [operationOf('GET', requestPath)[0], requestPath])
  )
  for (const requestPath of oneReadPerOperation.values()) {
    await check(t, { method: 'GET', path: requestPath }, 429, limitedUrl)
  }
  await check(t, validation, 429, limitedUrl)
})

test.serial('browsers on other sites may validate decks (CORS preflight)', async (t) => {
  const response = await send({
    method: 'OPTIONS',
    path: '/decklists/validate',
    headers: {
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  })
  t.is(response.status, 204)
  t.is(response.headers.get('access-control-allow-origin'), '*')
  t.regex(response.headers.get('access-control-allow-methods') ?? '', /POST/)
  t.regex(response.headers.get('access-control-allow-headers') ?? '', /content-type/i)
})

// The database allows null in these columns, but every write path requires a value
const NOT_NULL_BY_VALIDATION = [
  'cards.role_restrictions',
  'cycles.name',
  'cycles.position',
  'cycles.size',
  'packs.name',
  'packs.position',
  'packs.cycle_id',
  'decklist_comments.comment',
]

const TABLE_OF_SCHEMA: Record<string, string> = {
  Card: 'cards',
  CardInPack: 'cards_in_packs',
  CardVersion: 'cards_in_packs',
  Pack: 'packs',
  Cycle: 'cycles',
  Trait: 'traits',
  Format: 'formats',
  Ruling: 'rulings',
  Deck: 'decks',
  Decklist: 'decklists',
  DecklistComment: 'decklist_comments',
}

test.serial('nullable in openapi.yml where the database allows null', async (t) => {
  const columns = await rowsOf(
    db()('information_schema.columns')
      .select('table_name', 'column_name', 'is_nullable')
      .where({ table_schema: 'public' })
  )
  const mismatches: string[] = []
  for (const [schemaName, table] of Object.entries(TABLE_OF_SCHEMA)) {
    for (const [property, nullable] of documentedNullability(schemaName)) {
      const column = columns.find((c) => c.table_name === table && c.column_name === property)
      if (!column || NOT_NULL_BY_VALIDATION.includes(`${table}.${property}`)) {
        continue
      }
      if ((column.is_nullable === 'YES') !== nullable) {
        mismatches.push(`${schemaName}.${property} (${table}.${property} ${column.is_nullable})`)
      }
    }
  }
  t.deepEqual(mismatches, [])
})

test.serial('every documented response was tested', (t) => {
  const documented = specOperations().flatMap(([name, operation]) =>
    Object.keys(operation.responses).map((status) => `${name} ${status}`)
  )
  t.deepEqual(
    documented.filter((response) => !tested.has(response)),
    []
  )
})

test.serial('the responses used every documented property', (t) => {
  for (const [name, operation] of specOperations()) {
    for (const status of Object.keys(operation.responses)) {
      coverage.declare(responseSchema(operation, status), `${name} ${status}`)
    }
  }
  t.deepEqual(coverage.gaps(), [])
})
