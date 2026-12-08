import { AsyncLocalStorage } from 'async_hooks'
import type { Knex } from 'knex'
import { pg } from './pg'

const currentTransaction = new AsyncLocalStorage<Knex.Transaction>()

export function db(): Knex {
  return currentTransaction.getStore() ?? pg
}

// The queries of a transaction share one connection: started together, they still run one
// after the other
export async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (currentTransaction.getStore()) {
    return work()
  }
  return pg.transaction((transaction) => currentTransaction.run(transaction, work))
}

// After the current transaction is committed (never on a rollback), or right away outside one
export function afterCommit(work: () => void): void {
  const transaction = currentTransaction.getStore()
  if (!transaction) {
    work()
    return
  }
  transaction.executionPromise.then(work, () => undefined)
}
