import { CardWithVersions, Format } from '@5rdb/api'
import { cardDataChanges, getAllFormats } from '../../gateways/storage/index'
import { getAllCardsWithVersions } from '../cardsWithVersions'

export interface ValidationData {
  readonly cards: readonly CardWithVersions[]
  readonly formats: readonly Format[]
}

// The copy is reloaded after every change this process makes through the gateways
// (cardDataChanges); the maximum age bounds how long changes from elsewhere (scripts, other
// processes) stay unseen
export const FIVE_MINUTES = 5 * 60 * 1000

let cached: { data: Promise<ValidationData>; expiresAt: number; changes: number } | undefined

async function load(): Promise<ValidationData> {
  const [cards, formats] = await Promise.all([getAllCardsWithVersions(), getAllFormats()])
  return { cards, formats }
}

export function getValidationData(): Promise<ValidationData> {
  if (cached && cached.expiresAt > Date.now() && cached.changes === cardDataChanges()) {
    return cached.data
  }
  // Taken before loading: a change during the load makes this copy old
  const changes = cardDataChanges()
  const data = load()
  cached = { data, expiresAt: Date.now() + FIVE_MINUTES, changes }
  // A failed load must not be cached
  data.catch(() => {
    if (cached?.data === data) {
      cached = undefined
    }
  })
  return data
}
