import type { Collection } from '@5rdb/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { privateApi } from '../api'
import { useCurrentUser } from '../providers/UserProvider'
import { ResourceQueries } from './resourceQueries'

export function useCollection() {
  const { currentUser } = useCurrentUser()
  const userId = currentUser?.public_id
  return useQuery({
    queryKey: ResourceQueries.collection(userId ?? ''),
    queryFn: () => privateApi.Collection.get().then((response) => response.data()),
    enabled: userId !== undefined,
  })
}

// The writes answer with the new collection, so it needs no refetch
export function useSetCollection(): (collection: Collection) => void {
  const { currentUser } = useCurrentUser()
  const queryClient = useQueryClient()
  return (collection) => {
    if (currentUser) {
      queryClient.setQueryData(ResourceQueries.collection(currentUser.public_id), collection)
    }
  }
}
