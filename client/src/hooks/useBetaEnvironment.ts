import { useQuery } from '@tanstack/react-query'
import { privateApi } from '../api'
import { ResourceQueries } from './resourceQueries'

export function useBetaEnvironment() {
  return useQuery({
    queryKey: ResourceQueries.betaUrl,
    queryFn: () => privateApi.Beta.url().then((response) => response.data()),
    staleTime: Infinity,
  })
}
