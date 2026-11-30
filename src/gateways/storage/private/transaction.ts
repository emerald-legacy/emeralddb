import { AsyncLocalStorage } from 'async_hooks'
import type { Knex } from 'knex'
import { pg } from './pg'

const currentTransaction = new AsyncLocalStorage<Knex.Transaction>()

/**
 * The database for a query: the transaction of `inTransaction` while one runs, the
 * connection pool otherwise. Every gateway queries through it, so the handlers don't
 * have to pass a transaction to each gateway function.
 */
export function db(): Knex {
  return currentTransaction.getStore() ?? pg
}

/**
 * Runs `work` in a database transaction: the gateway calls in it are committed together
 * when it resolves and rolled back when it throws. Inside another `inTransaction`, it
 * joins the outer transaction.
 *
 * The queries of a transaction share one connection, so they run one after the other
 * even when started together.
 */
export async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (currentTransaction.getStore()) {
    return work()
  }
  return pg.transaction((transaction) => currentTransaction.run(transaction, work))
}
