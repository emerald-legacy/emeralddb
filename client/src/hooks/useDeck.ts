import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

/** A deck with all its versions */
export function useDeck(deckId: string) {
  return useQuery({
    queryKey: ResourceQueries.deck(deckId),
    queryFn: () => publicApi.Deck.find({ deckId }).then((response) => response.data()),
  })
}
