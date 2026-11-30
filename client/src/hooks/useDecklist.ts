import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

/** A decklist, or the latest version of a deck by the deck's id */
export function useDecklist(decklistId: string) {
  return useQuery({
    queryKey: ResourceQueries.decklist(decklistId),
    queryFn: () => publicApi.Decklist.find({ decklistId }).then((response) => response.data()),
  })
}
