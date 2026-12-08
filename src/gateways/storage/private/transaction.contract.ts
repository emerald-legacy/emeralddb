import '../../../contractEnv'
import test from 'ava'
import { pg } from './pg'
import { afterCommit, db, inTransaction } from './transaction'

// A table of its own, so these tests don't depend on the schema or the other tests' data
const TABLE = 'transaction_test'

// Through the pool, so inside a transaction it sees what other connections see
async function storedIds(): Promise<number[]> {
  const rows = await pg<{ id: number }>(TABLE).select('id').orderBy('id')
  return rows.map((row) => row.id)
}

async function insert(id: number): Promise<void> {
  await db()(TABLE).insert({ id })
}

test.before(async () => {
  await pg.schema.dropTableIfExists(TABLE)
  await pg.schema.createTable(TABLE, (table) => {
    table.integer('id').primary()
  })
})

test.beforeEach(async () => {
  await pg(TABLE).delete()
})

test.after.always(async () => {
  await pg.schema.dropTableIfExists(TABLE)
  await pg.destroy()
})

test.serial('the writes are stored when the work succeeds', async (t) => {
  await inTransaction(async () => {
    await insert(1)
    await insert(2)
  })
  t.deepEqual(await storedIds(), [1, 2])
})

test.serial('an error rolls back the writes before it', async (t) => {
  await t.throwsAsync(
    inTransaction(async () => {
      await insert(1)
      await new Promise((resolve) => setTimeout(resolve, 1))
      await insert(2)
      throw new Error('a later write failed')
    }),
    { message: 'a later write failed' }
  )
  t.deepEqual(await storedIds(), [])
})

test.serial('other connections only see the writes after the commit', async (t) => {
  await inTransaction(async () => {
    await insert(1)
    t.deepEqual(await storedIds(), [])
  })
  t.deepEqual(await storedIds(), [1])
})

test.serial('parallel writes are part of the transaction', async (t) => {
  await t.throwsAsync(
    inTransaction(async () => {
      await Promise.all([insert(1), insert(2), insert(3)])
      throw new Error('failed')
    })
  )
  t.deepEqual(await storedIds(), [])
})

test.serial('a nested inTransaction is rolled back with the outer one', async (t) => {
  await t.throwsAsync(
    inTransaction(async () => {
      await insert(1)
      await inTransaction(() => insert(2))
      throw new Error('failed after the nested one')
    })
  )
  t.deepEqual(await storedIds(), [])
})

test.serial('a failing query rolls back the transaction', async (t) => {
  await t.throwsAsync(
    inTransaction(async () => {
      await insert(1)
      await insert(1)
    })
  )
  t.deepEqual(await storedIds(), [])
})

test.serial('afterCommit waits for the commit', async (t) => {
  const done: string[] = []
  await inTransaction(async () => {
    await insert(1)
    afterCommit(() => done.push('after commit'))
    t.deepEqual(done, [])
  })
  t.deepEqual(done, ['after commit'])
})

test.serial('afterCommit never runs for a rollback', async (t) => {
  const done: string[] = []
  await t.throwsAsync(
    inTransaction(async () => {
      afterCommit(() => done.push('after commit'))
      throw new Error('failed')
    })
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  t.deepEqual(done, [])
})

test.serial('outside a transaction, afterCommit runs right away', (t) => {
  const done: string[] = []
  afterCommit(() => done.push('now'))
  t.deepEqual(done, ['now'])
})
