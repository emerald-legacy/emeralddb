import '../../../contractEnv'
import path from 'path'
import test from 'ava'
import {
  acknowledgePacks,
  getCollectionState,
  getOwnedPacks,
  markCollectionSaved,
  replaceOwnedPacks,
} from './collection'
import { db, inTransaction } from './transaction'

let userId = ''

test.before(async () => {
  await db().migrate.latest({
    directory: path.resolve(__dirname, '..', '..', '..', '..', '..', 'migrations'),
  })
})

test.beforeEach(async () => {
  await db().raw('TRUNCATE users, cycles, packs, user_collections, user_packs CASCADE')
  await db()('cycles').insert({ id: 'core', name: 'Core', position: 1, size: 2, publisher: 'ffg' })
  await db()('packs').insert([
    { id: 'core', name: 'Core Set', position: 1, cycle_id: 'core', released_at: null },
    { id: 'tears', name: 'Tears', position: 2, cycle_id: 'core', released_at: null },
  ])
  const [user] = await db()('users')
    .insert({ id: 'auth0|player', name: 'Player', roles: [] })
    .returning('public_id')
  userId = user.public_id
})

test.after.always(async () => {
  await db().destroy()
})

test.serial('a user without a collection has no state and no packs', async (t) => {
  t.is(await getCollectionState(userId), undefined)
  t.deepEqual(await getOwnedPacks(userId), [])
})

test.serial('replaceOwnedPacks replaces every owned pack', async (t) => {
  await replaceOwnedPacks(userId, [
    { pack_id: 'core', quantity: 2 },
    { pack_id: 'tears', quantity: 1 },
  ])
  await replaceOwnedPacks(userId, [{ pack_id: 'core', quantity: 3 }])
  t.deepEqual(await getOwnedPacks(userId), [{ pack_id: 'core', quantity: 3 }])
  await replaceOwnedPacks(userId, [])
  t.deepEqual(await getOwnedPacks(userId), [])
})

test.serial('the database rejects quantities outside 1 to 3', async (t) => {
  await t.throwsAsync(replaceOwnedPacks(userId, [{ pack_id: 'core', quantity: 4 }]))
  await t.throwsAsync(replaceOwnedPacks(userId, [{ pack_id: 'core', quantity: 0 }]))
})

test.serial('a failed replace inside a transaction keeps the old packs', async (t) => {
  await replaceOwnedPacks(userId, [{ pack_id: 'core', quantity: 1 }])
  await t.throwsAsync(
    inTransaction(() => replaceOwnedPacks(userId, [{ pack_id: 'unknown', quantity: 1 }]))
  )
  t.deepEqual(await getOwnedPacks(userId), [{ pack_id: 'core', quantity: 1 }])
})

test.serial('acknowledgePacks adds ids once and keeps the save time', async (t) => {
  await acknowledgePacks(userId, ['tears'])
  t.deepEqual(await getCollectionState(userId), {
    user_id: userId,
    updated_at: null,
    acknowledged_pack_ids: ['tears'],
  })
  const savedAt = new Date('2026-12-05T10:00:00.000Z')
  await markCollectionSaved(userId, savedAt)
  await acknowledgePacks(userId, ['core', 'tears'])
  t.deepEqual(await getCollectionState(userId), {
    user_id: userId,
    updated_at: savedAt.toISOString(),
    acknowledged_pack_ids: ['core', 'tears'],
  })
  await acknowledgePacks(userId, [])
  t.deepEqual((await getCollectionState(userId))?.acknowledged_pack_ids, ['core', 'tears'])
})

test.serial('deleting a pack or a user deletes their collection rows', async (t) => {
  await replaceOwnedPacks(userId, [
    { pack_id: 'core', quantity: 1 },
    { pack_id: 'tears', quantity: 1 },
  ])
  await markCollectionSaved(userId, new Date())
  await db()('packs').where('id', 'tears').delete()
  t.deepEqual(await getOwnedPacks(userId), [{ pack_id: 'core', quantity: 1 }])
  await db()('users').where('public_id', userId).delete()
  t.deepEqual(await getOwnedPacks(userId), [])
  t.is(await getCollectionState(userId), undefined)
})
