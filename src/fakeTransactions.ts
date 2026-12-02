// A test helper, like testUtils.ts, but it loads the gateways, so testEnv comes first
import './testEnv'
// `import = require` keeps the module object assignable, so inTransaction can be replaced
import transactionStore = require('./gateways/storage/private/transaction')

/**
 * Replaces inTransaction, which needs a database, with one that only runs the work.
 * Returns whether the work of an inTransaction is running, for checks in stubs.
 */
export function fakeTransactions(): () => boolean {
  let open = false
  transactionStore.inTransaction = async <T>(work: () => Promise<T>): Promise<T> => {
    open = true
    try {
      return await work()
    } finally {
      open = false
    }
  }
  return () => open
}
