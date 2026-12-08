import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { DeckValidation, Decklists$validate } from '@5rdb/api'
import { publicApi } from '../api'
import useDebounce from './useDebounce'
import { ResourceQueries } from './resourceQueries'

const DEBOUNCE_MS = 300

type DeckToValidate = Decklists$validate['request']['body']

export function useDeckValidation(
  cards: Record<string, number>,
  format: string
): { validation: DeckValidation | undefined; failed: boolean } {
  // Changes only with the content: a new object on every render would restart the debounce
  const content = JSON.stringify({ cards, format })
  const snapshot = useMemo<DeckToValidate>(() => ({ cards: { ...cards }, format }), [content])
  const deck = useDebounce(snapshot, DEBOUNCE_MS)

  const { data, isError } = useQuery({
    queryKey: ResourceQueries.deckValidation(deck),
    queryFn: () => publicApi.Decklist.validate({ body: deck }).then((response) => response.data()),
    enabled: deck.format !== '',
    placeholderData: keepPreviousData,
  })
  return { validation: data, failed: isError }
}
