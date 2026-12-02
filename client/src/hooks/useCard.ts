import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

export function useCard(cardId: string) {
  return useQuery({
    queryKey: ResourceQueries.card(cardId),
    queryFn: () => publicApi.Card.find({ cardId }).then((response) => response.data()),
  })
}
