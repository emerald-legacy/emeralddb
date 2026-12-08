import '../../../contractEnv'
import path from 'path'
import test from 'ava'
import { getPublishedDecklistSummaries } from './decklist'
import { db } from './transaction'

test.before(async () => {
  await db().migrate.latest({
    directory: path.resolve(__dirname, '..', '..', '..', '..', '..', 'migrations'),
  })
  await db().raw('TRUNCATE users, decks, decklists CASCADE')
  const [owner] = await db()('users')
    .insert({ id: 'auth0|owner', name: 'Owner', roles: [] })
    .returning('public_id')
  await db()('decks').insert({ id: 'deck', owner_id: owner.public_id, forked_from: null })
  const decklist = (id: string, cards: Record<string, number>, published: boolean) => ({
    id,
    deck_id: 'deck',
    format: 'emerald',
    name: id,
    version_number: '1.0',
    cards,
    published_date: published ? '2026-01-02T10:00:00.000Z' : null,
    created_at: '2026-01-01T10:00:00.000Z',
    owner_id: owner.public_id,
  })
  await db()('decklists').insert([
    decklist('walls', { 'hida-guardian': 3, 'way-of-the-crab': 1 }, true),
    decklist('guardians', { 'hida-guardian': 1, 'way-of-the-crab': 0 }, true),
    decklist('odd-id', { 'say "hi"\\': 2 }, true),
    decklist('draft', { 'hida-guardian': 3 }, false),
  ])
})

test.after.always(async () => {
  await db().destroy()
})

async function idsWith(cardIds: string[]): Promise<string[]> {
  return (await getPublishedDecklistSummaries(cardIds)).map((decklist) => decklist.id).sort()
}

test.serial('without cards, every published decklist', async (t) => {
  t.deepEqual(await idsWith([]), ['guardians', 'odd-id', 'walls'])
})

test.serial('only published decklists with a copy of every card', async (t) => {
  t.deepEqual(await idsWith(['hida-guardian']), ['guardians', 'walls'])
  t.deepEqual(await idsWith(['hida-guardian', 'way-of-the-crab']), ['walls'])
  t.deepEqual(await idsWith(['no-such-card']), [])
})

test.serial('quotes and backslashes in a card id are matched as they are', async (t) => {
  t.deepEqual(await idsWith(['say "hi"\\']), ['odd-id'])
})

test.serial('only the columns of a summary, not the description', async (t) => {
  const [walls] = await getPublishedDecklistSummaries(['way-of-the-crab'])
  t.deepEqual(Object.keys(walls).sort(), [
    'cards',
    'format',
    'id',
    'name',
    'owner_id',
    'primary_clan',
    'published_date',
    'secondary_clan',
    'version_number',
  ])
})
