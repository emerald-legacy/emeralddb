import { Navigate, useParams } from 'react-router'
import { DeckEditor } from '../components/builder/DeckEditor'
import { latestDecklistForDeck } from '../components/deck/DecklistTabs'
import { Loading } from '../components/Loading'
import { RequestError } from '../components/RequestError'
import { errorMessage } from '../api'
import { useDeck } from '../hooks/useDeck'
import { useCurrentUser } from '../providers/UserProvider'

import type { JSX } from 'react'

export function EditDeckView(): JSX.Element {
  const params = useParams<{ id: string }>()
  const query = useDeck(params.id!)
  const { currentUser } = useCurrentUser()

  if (query.isPending) {
    return <Loading />
  }
  if (query.isError) {
    return <RequestError requestError={errorMessage(query.error)} />
  }

  const deck = query.data
  // The route is only rendered once the user has loaded (AuthenticatedRoute)
  if (!currentUser || deck.owner_id !== currentUser.public_id) {
    return <Navigate to={`/decks/${params.id!}`} replace />
  }

  const latestDecklist = latestDecklistForDeck(deck)

  return <DeckEditor existingDecklist={latestDecklist} />
}
