import { CardWithVersions, Format } from '@5rdb/api'
import { getAllFormats } from '../../gateways/storage/index'
import { getAllCardsWithVersions } from '../cardsWithVersions'

export interface ValidationData {
  readonly cards: readonly CardWithVersions[]
  readonly formats: readonly Format[]
}

// Writes clear only this process's copy (middlewares/clearValidationData.ts); the maximum
// age bounds how long other processes validate against old data
export const FIVE_MINUTES = 5 * 60 * 1000

let cached: { data: Promise<ValidationData>; expiresAt: number } | undefined

async function load(): Promise<ValidationData> {
  const [cards, formats] = await Promise.all([getAllCardsWithVersions(), getAllFormats()])
  return { cards, formats }
}

export function getValidationData(): Promise<ValidationData> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data
  }
  const data = load()
  cached = { data, expiresAt: Date.now() + FIVE_MINUTES }
  // A failed load must not be cached
  data.catch(() => {
    if (cached?.data === data) {
      cached = undefined
    }
  })
  return data
}

export function clearValidationData(): void {
  cached = undefined
}
