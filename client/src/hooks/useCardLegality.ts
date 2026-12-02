import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

export function useCardLegality(cardId: string) {
  return useQuery({
    queryKey: ResourceQueries.cardLegality(cardId),
    queryFn: () => publicApi.Card.legality({ cardId }).then((response) => response.data()),
  })
}
