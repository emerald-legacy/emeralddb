import '../testEnv'
import test from 'ava'
import { validate } from '../middlewares/validator'
import { SKIRMISH_RULES, STANDARD_RULES } from '../testUtils'
import { schema as createCycleSchema } from './createCycle'
import { schema as createPackSchema } from './createPack'
import { schema as importPackSchema } from './importPack'
import { schema as updateCardInPackSchema } from './updateCardInPack'
import { schema as insertOrUpdateFormatSchema } from './insertOrUpdateFormat'
import { schema as updateTraitSchema } from './updateTrait'
import { schema as createDeckSchema } from './createDeck'
import { schema as createDecklistSchema } from './createDecklist'
import { schema as validateDecklistSchema } from './validateDecklist'
import { schema as updateUserSchema } from './updateUser'
import { schema as createRulingSchema } from './createRuling'
import { schema as updateRulingSchema } from './updateRuling'
import { schema as createCommentSchema } from './createDecklistComment'
import { schema as updateCommentSchema } from './updateDecklistComment'
import { schema as updateCollectionSchema } from './updateCollection'
import { schema as acknowledgePacksSchema } from './acknowledgePacks'

type Schema = Parameters<typeof validate>[0]

function runValidation(schema: Schema, body: unknown) {
  const statusCalls: number[] = []
  const res = {
    status(code: number) {
      statusCalls.push(code)
      return { send: () => undefined }
    },
  }
  let nextCalls = 0
  validate(schema)({ body, query: {} }, res, () => {
    nextCalls += 1
  })
  return { statusCalls, nextCalls }
}

function assertAccepted(
  t: import('ava').ExecutionContext,
  schema: Schema,
  body: unknown,
  msg = ''
) {
  const { statusCalls, nextCalls } = runValidation(schema, body)
  t.is(nextCalls, 1, `accepted: ${msg}`)
  t.deepEqual(statusCalls, [], `no error status: ${msg}`)
}

function assertRejected(
  t: import('ava').ExecutionContext,
  schema: Schema,
  body: unknown,
  msg = ''
) {
  const { statusCalls, nextCalls } = runValidation(schema, body)
  t.is(nextCalls, 0, `rejected: ${msg}`)
  t.deepEqual(statusCalls, [400], `400 status: ${msg}`)
}

// --- createCycle -----------------------------------------------------------

test('createCycle accepts the real client payload', (t) => {
  assertAccepted(t, createCycleSchema, {
    name: 'Core Set',
    size: 100,
    position: 1,
    publisher: 'emerald-legacy',
  })
})

test('createCycle rejects a missing required field', (t) => {
  assertRejected(t, createCycleSchema, { size: 100, position: 1, publisher: 'x' })
})

test('createCycle rejects an unknown key', (t) => {
  assertRejected(t, createCycleSchema, {
    name: 'Core',
    size: 100,
    position: 1,
    publisher: 'x',
    rotated: false,
  })
})

test('createCycle rejects an id in the body, it is in the path', (t) => {
  assertRejected(t, createCycleSchema, {
    id: 'core',
    name: 'Core',
    size: 100,
    position: 1,
    publisher: 'x',
  })
})

// --- createPack ------------------------------------------------------------

test('createPack accepts the minimal (ManageCyclesView) payload', (t) => {
  assertAccepted(t, createPackSchema, { cycle_id: 'core', name: 'Pack', position: 1 })
})

test('createPack accepts the full (EditPackView) payload', (t) => {
  assertAccepted(t, createPackSchema, {
    name: 'Pack',
    position: 1,
    cycle_id: 'core',
    publisher_id: 'ffg',
    released_at: '2021-01-01',
    rotated: true,
  })
})

// --- importPack ------------------------------------------------------------

test('importPack accepts pack + cards + cardsInPack', (t) => {
  assertAccepted(t, importPackSchema, {
    pack: { id: 'p', name: 'Pack', position: 1, cycle_id: 'c' },
    cards: [],
    cardsInPack: [],
  })
})

test('importPack accepts the traits of the exported cards', (t) => {
  assertAccepted(t, importPackSchema, {
    pack: { id: 'p', name: 'Pack', position: 1, cycle_id: 'c' },
    cards: [],
    cardsInPack: [],
    traits: [{ id: 'bushi', name: 'Bushi' }],
  })
})

test('importPack rejects a trait without a name', (t) => {
  assertRejected(t, importPackSchema, {
    pack: { id: 'p', name: 'Pack', position: 1, cycle_id: 'c' },
    cards: [],
    cardsInPack: [],
    traits: [{ id: 'bushi' }],
  })
})

test('importPack checks the pack, its cards and its printings like the editors do', (t) => {
  const pack = { id: 'p', name: 'Pack', position: 1, cycle_id: 'c' }
  const card = { id: 'c1', name: 'Card', faction: 'crab', side: 'dynasty', type: 'character' }
  const printing = { card_id: 'c1', pack_id: 'p', rotated: false }
  const valid = { pack, cards: [{ ...card, is_unique: false }], cardsInPack: [printing] }
  assertAccepted(t, importPackSchema, valid)
  assertRejected(t, importPackSchema, { ...valid, pack: { id: 'p' } }, 'pack without a name')
  assertRejected(t, importPackSchema, { ...valid, cards: [card] }, 'card without is_unique')
  assertRejected(
    t,
    importPackSchema,
    { ...valid, cardsInPack: [{ ...printing, rotated: null }] },
    'printing with rotated null'
  )
})

test('importPack rejects a missing required array', (t) => {
  assertRejected(t, importPackSchema, {
    pack: { id: 'p', name: 'Pack', position: 1, cycle_id: 'c' },
    cards: [],
  })
})

// --- cards-in-packs --------------------------------------------------------

test('updateCardInPack accepts a printing with empty strings', (t) => {
  assertAccepted(t, updateCardInPackSchema, {
    flavor: '',
    illustrator: '',
    image_url: '',
    position: '',
    quantity: 0,
    rotated: false,
  })
})

test('updateCardInPack rejects the ids in the body, they are in the path', (t) => {
  assertRejected(t, updateCardInPackSchema, { card_id: 'c', pack_id: 'p', rotated: false })
})

// --- formats / traits ------------------------------------------------------

test('insertOrUpdateFormat accepts a format with null optionals', (t) => {
  assertAccepted(t, insertOrUpdateFormatSchema, {
    name: 'Standard',
    legal_packs: [],
    supported: true,
    position: 0,
    maintainer: null,
    description: null,
    info_link: null,
    ...STANDARD_RULES,
  })
  assertAccepted(t, insertOrUpdateFormatSchema, {
    name: 'Skirmish',
    supported: true,
    position: 0,
    ...SKIRMISH_RULES,
  })
})

test('insertOrUpdateFormat rejects deck rules that make no sense', (t) => {
  const format = { name: 'Standard', supported: true, position: 0, ...STANDARD_RULES }
  assertRejected(t, insertOrUpdateFormatSchema, { ...format, deck_maximum: 39 })
  assertRejected(t, insertOrUpdateFormatSchema, { ...format, max_copies: 0 })
  assertRejected(t, insertOrUpdateFormatSchema, { ...format, deck_minimum: 0 })
  assertRejected(t, insertOrUpdateFormatSchema, { ...format, card_types: ['ring'] })
  assertRejected(t, insertOrUpdateFormatSchema, { ...format, card_types: ['event', 'event'] })
  const { deck_minimum: _, ...withoutMinimum } = format
  assertRejected(t, insertOrUpdateFormatSchema, withoutMinimum)
})

test('insertOrUpdateFormat rejects a missing name or an id in the body', (t) => {
  assertRejected(t, insertOrUpdateFormatSchema, { supported: true, position: 0 })
  assertRejected(t, insertOrUpdateFormatSchema, {
    id: 'std',
    name: 'Standard',
    supported: true,
    position: 0,
  })
})

test('updateTrait accepts a name and rejects an id in the body', (t) => {
  assertAccepted(t, updateTraitSchema, { name: 'Water' })
  assertRejected(t, updateTraitSchema, { id: 'water', name: 'Water' })
})

// --- createDeck ------------------------------------------------------------

test('createDeck accepts an empty body', (t) => {
  assertAccepted(t, createDeckSchema, {})
})

test('createDeck accepts a forkedFrom id', (t) => {
  assertAccepted(t, createDeckSchema, { forkedFrom: 'deck-1' })
})

// --- createDecklist --------------------------------------------------------

test('createDecklist accepts an empty description with a real format + name', (t) => {
  assertAccepted(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: 'standard',
    name: 'New Deck',
    description: '',
    version_number: '0.1',
    cards: {},
    card_pack_ids: {},
  })
})

test('createDecklist rejects an empty format (required, non-empty)', (t) => {
  assertRejected(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: '',
    name: 'New Deck',
    version_number: '0.1',
    cards: {},
  })
})

test('createDecklist accepts a description of 50,000 characters, not more', (t) => {
  const decklist = {
    deck_id: 'deck-1',
    format: 'emerald',
    name: 'Deck',
    version_number: '1.0',
    cards: {},
  }
  assertAccepted(t, createDecklistSchema, { ...decklist, description: 'x'.repeat(50_000) })
  assertRejected(t, createDecklistSchema, { ...decklist, description: 'x'.repeat(50_001) })
})

test('createDecklist rejects an empty name (required, non-empty)', (t) => {
  assertRejected(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: 'standard',
    name: '',
    version_number: '0.1',
    cards: {},
  })
})

test('createDecklist rejects an unknown key', (t) => {
  assertRejected(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: 'standard',
    name: 'D',
    version_number: '0.1',
    cards: {},
    bogus: true,
  })
})

test('createDecklist rejects fractional quantities', (t) => {
  assertRejected(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: 'standard',
    name: 'D',
    version_number: '0.1',
    cards: { 'some-card': 1.5 },
  })
})

test('createDecklist rejects card quantities above 3', (t) => {
  assertRejected(t, createDecklistSchema, {
    deck_id: 'deck-1',
    format: 'standard',
    name: 'D',
    version_number: '0.1',
    cards: { 'some-card': 4 },
  })
})

// --- validateDecklist ------------------------------------------------------

test('validateDecklist accepts cards + format', (t) => {
  assertAccepted(t, validateDecklistSchema, { cards: {}, format: 'standard' })
})

test('validateDecklist accepts any number of copies a deck builder can send', (t) => {
  assertAccepted(t, validateDecklistSchema, {
    cards: { 'a-card': 0, 'b-card': 3, 'c-card': 4, 'd-card': 10 },
    format: 'emerald',
  })
})

test('validateDecklist rejects quantities no deck can have', (t) => {
  for (const quantity of [1.5, -1, 11, 'three']) {
    assertRejected(
      t,
      validateDecklistSchema,
      { cards: { 'a-card': quantity }, format: 'emerald' },
      String(quantity)
    )
  }
})

test('validateDecklist rejects more than 200 different cards', (t) => {
  const cards = (count: number) =>
    Object.fromEntries(Array.from({ length: count }, (_, index) => [`card-${index}`, 1]))
  assertAccepted(t, validateDecklistSchema, { cards: cards(200), format: 'emerald' })
  assertRejected(t, validateDecklistSchema, { cards: cards(201), format: 'emerald' })
})

test('validateDecklist rejects a missing format', (t) => {
  assertRejected(t, validateDecklistSchema, { cards: {} })
})

// --- updateUser ------------------------------------------------------------

test('updateUser accepts { name }', (t) => {
  assertAccepted(t, updateUserSchema, { name: 'Alice' })
})

test('updateUser rejects an unknown roles key', (t) => {
  assertRejected(t, updateUserSchema, { name: 'Alice', roles: ['data_admin'] })
})

// --- rulings ---------------------------------------------------------------

test('createRuling accepts empty source/link (nullable columns)', (t) => {
  assertAccepted(t, createRulingSchema, { card_id: 'c', text: 'ruling', source: '', link: '' })
})

test('createRuling accepts a missing source/link (nullable columns)', (t) => {
  assertAccepted(t, createRulingSchema, { card_id: 'c', text: 'ruling' })
})

test('createRuling rejects a missing text (required)', (t) => {
  assertRejected(t, createRulingSchema, { card_id: 'c', source: '', link: '' })
})

test('createRuling rejects an empty text (required, non-empty)', (t) => {
  assertRejected(t, createRulingSchema, { card_id: 'c', text: '', source: '', link: '' })
})

test('updateRuling accepts a ruling without id', (t) => {
  assertAccepted(t, updateRulingSchema, { card_id: 'c', text: 'ruling', source: '', link: '' })
})

test('updateRuling rejects an id in the body, it is in the path', (t) => {
  assertRejected(t, updateRulingSchema, {
    id: 5,
    card_id: 'c',
    text: 'ruling',
    source: '',
    link: '',
  })
})

// --- comments --------------------------------------------------------------

test('createDecklistComment accepts a top-level comment (no parent_comment_id)', (t) => {
  assertAccepted(t, createCommentSchema, { comment: 'nice' })
})

test('createDecklistComment rejects a decklist id in the body, it is in the path', (t) => {
  assertRejected(t, createCommentSchema, { comment: 'nice', decklist_id: 'd1' })
})

test('createDecklistComment accepts a reply (with parent_comment_id)', (t) => {
  assertAccepted(t, createCommentSchema, {
    comment: 'reply',
    parent_comment_id: 'c1',
  })
})

test('updateDecklistComment accepts { comment }', (t) => {
  assertAccepted(t, updateCommentSchema, { comment: 'edited' })
})

test('comments may have 10,000 characters, not more', (t) => {
  const longest = 'x'.repeat(10_000)
  const tooLong = 'x'.repeat(10_001)
  assertAccepted(t, createCommentSchema, { comment: longest })
  assertRejected(t, createCommentSchema, { comment: tooLong })
  assertAccepted(t, updateCommentSchema, { comment: longest })
  assertRejected(t, updateCommentSchema, { comment: tooLong })
})

// --- null-valued optional fields -------------------------------------------
// Optional columns are NULL in the database, so a client that loads an entity and
// saves it back sends null. Joi rejects null unless it is explicitly allowed.

test('createDecklist accepts a saved-back decklist with a null description', (t) => {
  assertAccepted(t, createDecklistSchema, {
    deck_id: 'd1',
    format: 'emerald',
    name: 'My Deck',
    description: null,
    version_number: '0.2',
    cards: { 'daidoji-hiroteru': 3 },
    card_pack_ids: { 'daidoji-hiroteru': 'core' },
  })
})

test('createDecklist rejects server-owned fields', (t) => {
  const decklist = {
    deck_id: 'd1',
    format: 'emerald',
    name: 'My Deck',
    version_number: '0.2',
    cards: { 'daidoji-hiroteru': 3 },
  }
  const serverOwned = {
    id: 'dl1',
    created_at: '2026-01-01T00:00:00.000Z',
    owner_id: '6f1c1f9e-5b7a-4a43-9a51-5d1f0f3d2b10',
    user_id: 'auth0|attacker',
    username: 'someone',
    // Publishing goes through POST /decklists/:id/publish, which validates the deck
    published_date: '2026-01-01T00:00:00.000Z',
    primary_clan: 'lion',
    secondary_clan: 'crane',
  }
  for (const [field, value] of Object.entries(serverOwned)) {
    assertRejected(t, createDecklistSchema, { ...decklist, [field]: value }, field)
  }
})

test('updateRuling accepts null source and link', (t) => {
  assertAccepted(t, updateRulingSchema, { card_id: 'c', text: 'ruling', source: null, link: null })
})

test('createRuling accepts null source and link', (t) => {
  assertAccepted(t, createRulingSchema, { card_id: 'c', text: 'ruling', source: null, link: null })
})

test('createPack accepts null optional fields', (t) => {
  assertAccepted(t, createPackSchema, {
    name: 'Pack',
    position: 1,
    cycle_id: 'core',
    publisher_id: null,
    released_at: null,
    rotated: null,
  })
})

test('createPack rejects an id or a size in the body', (t) => {
  assertRejected(t, createPackSchema, { id: 'p', name: 'Pack', position: 1, cycle_id: 'core' })
  assertRejected(t, createPackSchema, { size: 1, name: 'Pack', position: 1, cycle_id: 'core' })
})

// --- updateCollection / acknowledgePacks ------------------------------------

test('updateCollection accepts owned packs with 1 to 3 copies', (t) => {
  assertAccepted(t, updateCollectionSchema, { packs: [] })
  assertAccepted(t, updateCollectionSchema, {
    packs: [
      { pack_id: 'core', quantity: 3 },
      { pack_id: 'tears', quantity: 1 },
    ],
  })
})

test('updateCollection rejects other quantities, duplicates and unknown fields', (t) => {
  assertRejected(t, updateCollectionSchema, { packs: [{ pack_id: 'core', quantity: 0 }] }, '0')
  assertRejected(t, updateCollectionSchema, { packs: [{ pack_id: 'core', quantity: 4 }] }, '4')
  assertRejected(t, updateCollectionSchema, { packs: [{ pack_id: 'core', quantity: 1.5 }] }, '1.5')
  assertRejected(
    t,
    updateCollectionSchema,
    {
      packs: [
        { pack_id: 'core', quantity: 1 },
        { pack_id: 'core', quantity: 2 },
      ],
    },
    'duplicate'
  )
  assertRejected(
    t,
    updateCollectionSchema,
    { packs: [{ pack_id: 'core', quantity: 1, owner: 'x' }] },
    'unknown pack field'
  )
  assertRejected(t, updateCollectionSchema, { packs: [], user_id: 'x' }, 'unknown field')
  assertRejected(t, updateCollectionSchema, {}, 'missing packs')
})

test('acknowledgePacks accepts a list of unique pack ids', (t) => {
  assertAccepted(t, acknowledgePacksSchema, { pack_ids: ['core', 'tears'] })
  assertRejected(t, acknowledgePacksSchema, { pack_ids: ['core', 'core'] }, 'duplicate')
  assertRejected(t, acknowledgePacksSchema, { pack_ids: [1] }, 'number')
  assertRejected(t, acknowledgePacksSchema, {}, 'missing')
})
