import { useQuery } from '@tanstack/react-query'
import { publicApi } from '../api'
import { ResourceQueries } from './resourceQueries'

export function useAuth0Config() {
  return useQuery({
    queryKey: ResourceQueries.auth0Config,
    queryFn: () => publicApi.Auth0.get().then((response) => response.data()),
    staleTime: Infinity,
  })
}
