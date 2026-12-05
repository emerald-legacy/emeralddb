import { useState } from 'react'
import { useCollection } from './useCollection'

const STORAGE_KEY = 'emeralddb.builder.onlyCollection'

export interface CardPool {
  // A saved collection exists, so the builder can filter by it
  available: boolean
  onlyCollection: boolean
  setOnlyCollection: (onlyCollection: boolean) => void
  ownedCopies: (cardId: string) => number
  inPool: (cardId: string) => boolean
}

function storedChoice(): boolean | undefined {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === null ? undefined : value === 'true'
  } catch {
    return undefined
  }
}

function storeChoice(onlyCollection: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(onlyCollection))
  } catch {
    // Private windows may block storage; the choice then lasts until the page is left
  }
}

export function useCardPool(): CardPool {
  const collection = useCollection().data
  const [choice, setChoice] = useState(storedChoice)
  const available = collection?.updated_at != null
  const onlyCollection = available && (choice ?? true)
  const ownedCopies = (cardId: string) => collection?.card_copies[cardId] ?? 0
  return {
    available,
    onlyCollection,
    setOnlyCollection: (value) => {
      setChoice(value)
      storeChoice(value)
    },
    ownedCopies,
    inPool: (cardId) => !onlyCollection || ownedCopies(cardId) > 0,
  }
}
