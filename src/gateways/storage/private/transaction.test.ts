import '../../../testEnv'
import test from 'ava'
import { pg } from './pg'
import { db, inTransaction } from './transaction'

// Stands in for Knex's transaction: the tests have no database
const fakeTransaction = { name: 'fake transaction' }
let transactionsStarted = 0
// unknown, so t.is can compare it with the fake
const currentDb = (): unknown => db()

test.before(() => {
  Object.defineProperty(pg, 'transaction', {
    configurable: true,
    value: async (callback: (transaction: unknown) => Promise<unknown>) => {
      transactionsStarted++
      return callback(fakeTransaction)
    },
  })
})

test.beforeEach(() => {
  transactionsStarted = 0
})

test.serial('outside a transaction, queries use the connection pool', (t) => {
  t.is(currentDb(), pg)
})

test.serial('inside inTransaction, queries use its transaction, also after an await', async (t) => {
  const result = await inTransaction(async () => {
    t.is(currentDb(), fakeTransaction)
    await new Promise((resolve) => setTimeout(resolve, 1))
    t.is(currentDb(), fakeTransaction)
    return 'done'
  })
  t.is(result, 'done')
  t.is(currentDb(), pg)
})

test.serial('a nested inTransaction joins the outer transaction', async (t) => {
  await inTransaction(async () => {
    await inTransaction(async () => {
      t.is(currentDb(), fakeTransaction)
    })
  })
  t.is(transactionsStarted, 1)
})

test.serial('an error in the work rejects inTransaction', async (t) => {
  await t.throwsAsync(
    inTransaction(async () => {
      throw new Error('write failed')
    }),
    { message: 'write failed' }
  )
  t.is(currentDb(), pg)
})
