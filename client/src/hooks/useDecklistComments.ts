import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

export function useDecklistComments(decklistId: string) {
  return useQuery({
    queryKey: ResourceQueries.decklistComments(decklistId),
    queryFn: () =>
      publicApi.Decklist.findComments({ decklistId }).then((response) => response.data()),
  })
}
