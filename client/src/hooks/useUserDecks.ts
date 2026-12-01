import { useQuery } from '@tanstack/react-query'
import { privateApi } from '../api'
import { ResourceQueries } from './resourceQueries'

// Only with the user loaded, so the request carries the token
export function useUserDecks(userId: string | undefined) {
  return useQuery({
    queryKey: ResourceQueries.userDecks(userId ?? ''),
    queryFn: () => privateApi.Deck.findForUser().then((response) => response.data()),
    enabled: userId !== undefined,
  })
}
