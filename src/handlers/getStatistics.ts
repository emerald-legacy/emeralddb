import { Statistics } from '@5rdb/api'
import { getStatistics } from '../gateways/storage'

export const FIVE_MINUTES = 5 * 60 * 1000

// Every visitor of the front page asks for them
let cached: { statistics: Promise<Statistics>; expiresAt: number } | undefined

export function handler(): Promise<Statistics> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.statistics
  }
  const statistics = getStatistics()
  cached = { statistics, expiresAt: Date.now() + FIVE_MINUTES }
  // A failed load must not be cached
  statistics.catch(() => {
    if (cached?.statistics === statistics) {
      cached = undefined
    }
  })
  return statistics
}
