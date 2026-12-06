// Loads the gateways, so testEnv must come first
import './testEnv'
import transactionStore = require('./gateways/storage/private/transaction')

/** Runs transactions without a database; the returned function tells whether one is open */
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
