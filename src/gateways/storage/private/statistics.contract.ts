import '../../../contractEnv'
import path from 'path'
import test from 'ava'
import { deleteDeck } from './deck'
import { getStatistics } from './statistics'
import { db } from './transaction'

test.before(async () => {
  await db().migrate.latest({
    directory: path.resolve(__dirname, '..', '..', '..', '..', '..', 'migrations'),
  })
})

test.beforeEach(async () => {
  await db().raw('TRUNCATE users, decks, decklists CASCADE')
})

test.after.always(async () => {
  await db().destroy()
})

async function insertUser(id: string): Promise<string> {
  const [user] = await db()('users').insert({ id, name: id, roles: [] }).returning('public_id')
  return user.public_id
}

async function insertDeck(
  id: string,
  ownerId: string,
  versions: { format: string; createdAt: string; published?: boolean }[]
): Promise<void> {
  await db()('decks').insert({ id, owner_id: ownerId, forked_from: null })
  for (const [index, version] of versions.entries()) {
    await db()('decklists').insert({
      id: `${id}-${index}`,
      deck_id: id,
      format: version.format,
      name: id,
      version_number: `1.${index}`,
      cards: {},
      published_date: version.published ? version.createdAt : null,
      created_at: version.createdAt,
      owner_id: ownerId,
    })
  }
}

test.serial('without decks, everything is 0', async (t) => {
  t.deepEqual(await getStatistics(), {
    decks: 0,
    deck_owners: 0,
    accounts: 0,
    published_decks: 0,
    decks_per_format: [],
  })
})

test.serial('decks, their owners and the published ones, per format', async (t) => {
  const alice = await insertUser('auth0|alice')
  const bob = await insertUser('auth0|bob')
  await insertUser('auth0|carol')
  await insertDeck('switched', alice, [
    { format: 'emerald', createdAt: '2026-01-01T10:00:00.000Z', published: true },
    { format: 'obsidian', createdAt: '2026-02-01T10:00:00.000Z' },
  ])
  await insertDeck('draft', alice, [{ format: 'emerald', createdAt: '2026-01-01T10:00:00.000Z' }])
  await insertDeck('twice-published', bob, [
    { format: 'emerald', createdAt: '2026-01-01T10:00:00.000Z', published: true },
    { format: 'emerald', createdAt: '2026-02-01T10:00:00.000Z', published: true },
  ])
  await insertDeck('empty', bob, [])
  await insertDeck('deleted', bob, [
    { format: 'skirmish', createdAt: '2026-01-01T10:00:00.000Z', published: true },
  ])
  await deleteDeck('deleted')

  t.deepEqual(await getStatistics(), {
    decks: 4,
    deck_owners: 2,
    accounts: 3,
    published_decks: 2,
    decks_per_format: [
      { format: 'emerald', decks: 2 },
      { format: 'obsidian', decks: 1 },
    ],
  })
})

test.serial('formats with as many decks are sorted by their id', async (t) => {
  const alice = await insertUser('auth0|alice')
  await insertDeck('b', alice, [{ format: 'skirmish', createdAt: '2026-01-01T10:00:00.000Z' }])
  await insertDeck('a', alice, [{ format: 'emerald', createdAt: '2026-01-01T10:00:00.000Z' }])
  t.deepEqual((await getStatistics()).decks_per_format, [
    { format: 'emerald', decks: 1 },
    { format: 'skirmish', decks: 1 },
  ])
})
