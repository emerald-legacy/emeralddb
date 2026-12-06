import { useParams } from 'react-router'
import { Loading } from '../components/Loading'
import { RequestError } from '../components/RequestError'
import { useCard } from '../hooks/useCard'
import { CardEditor } from '../components/forms/CardEditor'
import { errorMessage } from '../api'

import type { JSX } from 'react'

export function EditCardView(): JSX.Element {
  const params = useParams<{ id: string }>()
  const query = useCard(params.id!)

  if (query.isPending) {
    return <Loading />
  }
  if (query.isError) {
    return <RequestError requestError={errorMessage(query.error)} />
  }

  const card = query.data

  return <CardEditor existingCard={card} editMode />
}
