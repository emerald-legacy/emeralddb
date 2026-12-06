import { useSyncExternalStore } from 'react'
import { useCollection } from './useCollection'

const STORAGE_KEY = 'emeralddb.builder.onlyCollection'

export interface CardPool {
  // A saved collection exists, so the builder can filter by it
  available: boolean
  onlyCollection: boolean
  setOnlyCollection: (onlyCollection: boolean) => void
  ownedCopies: (cardId: string) => number
  inPool: (cardId: string) => boolean
  // The format's limit, or the owned copies if there are fewer and the pool is the collection
  copyLimit: (cardId: string, formatLimit: number) => { limit: number; title?: string }
}

function storedChoice(): boolean | undefined {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === null ? undefined : value === 'true'
  } catch {
    return undefined
  }
}

// Shared by every useCardPool, so the card list and the deck pane switch together
let choice = storedChoice()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setChoice(onlyCollection: boolean): void {
  choice = onlyCollection
  try {
    window.localStorage.setItem(STORAGE_KEY, String(onlyCollection))
  } catch {
    // Private windows may block storage; the choice then lasts until the page is left
  }
  listeners.forEach((listener) => listener())
}

export function useCardPool(): CardPool {
  const collection = useCollection().data
  const currentChoice = useSyncExternalStore(subscribe, () => choice)
  const available = collection?.updated_at != null
  const onlyCollection = available && (currentChoice ?? true)
  const ownedCopies = (cardId: string) => collection?.card_copies[cardId] ?? 0
  return {
    available,
    onlyCollection,
    setOnlyCollection: setChoice,
    ownedCopies,
    inPool: (cardId) => !onlyCollection || ownedCopies(cardId) > 0,
    copyLimit: (cardId, formatLimit) => {
      const owned = ownedCopies(cardId)
      if (!onlyCollection || owned >= formatLimit) {
        return { limit: formatLimit }
      }
      return { limit: owned, title: `You own ${owned === 1 ? '1 copy' : `${owned} copies`}` }
    },
  }
}
