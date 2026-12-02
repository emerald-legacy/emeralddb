import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

// Also takes a deck id, for the deck's latest version
export function useDecklist(decklistId: string) {
  return useQuery({
    queryKey: ResourceQueries.decklist(decklistId),
    queryFn: () => publicApi.Decklist.find({ decklistId }).then((response) => response.data()),
  })
}
