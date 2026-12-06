import { getAllCardVersions, getCard } from '../gateways/storage/index'
import { Request } from 'express'
import { getAllRulingsForCard } from '../gateways/storage/private/ruling'
import { CardWithDetails } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<{ cardId: string }>): Promise<CardWithDetails> {
  const card = await getCard(req.params.cardId)
  if (!card) {
    throw new HttpError(404, `Card with id ${req.params.cardId} doesn't exist.`)
  }
  const cardVersions = await getAllCardVersions(card.id)
  const rulings = await getAllRulingsForCard(card.id)
  return {
    ...card,
    versions: cardVersions.map((version) => ({ ...version })),
    rulings: rulings.map((ruling) => ({ ...ruling })),
  }
}
