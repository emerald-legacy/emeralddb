import '../testEnv'
import test from 'ava'
import { Statistics } from '@5rdb/api'
import { FIVE_MINUTES, handler } from './getStatistics'
import statisticsStore = require('../gateways/storage/private/statistics')

const STATISTICS: Statistics = {
  decks: 3,
  deck_owners: 2,
  accounts: 5,
  published_decks: 1,
  decks_per_format: [{ format: 'emerald', decks: 3 }],
}

const realNow = Date.now
let now = realNow()

// Each test starts after the copy of the one before has expired
test.beforeEach(() => {
  now += 2 * FIVE_MINUTES
  Date.now = () => now
})

test.after.always(() => {
  Date.now = realNow
})

function stubStore() {
  const loads = { count: 0 }
  statisticsStore.getStatistics = async () => {
    loads.count += 1
    return STATISTICS
  }
  return loads
}

test.serial('the statistics are loaded once, also by parallel callers', async (t) => {
  const loads = stubStore()
  const [first] = await Promise.all([handler(), handler()])
  t.deepEqual(first, STATISTICS)
  now += FIVE_MINUTES - 1
  await handler()
  t.is(loads.count, 1)
})

test.serial('the statistics are loaded again after five minutes', async (t) => {
  const loads = stubStore()
  await handler()
  now += FIVE_MINUTES + 1
  await handler()
  t.is(loads.count, 2)
})

test.serial('a failed load is not kept', async (t) => {
  const loads = stubStore()
  const working = statisticsStore.getStatistics
  statisticsStore.getStatistics = async () => {
    throw new Error('database down')
  }
  await t.throwsAsync(handler(), { message: 'database down' })
  statisticsStore.getStatistics = working
  await handler()
  t.is(loads.count, 1)
})
