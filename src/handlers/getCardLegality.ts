import { Request } from 'express'
import { CardFormatsLegality, Cards$legality } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'
import { getValidationData } from './validators/validationData'
import { cardLegality } from './validators/cardLegality'

export async function handler(
  req: Request<Cards$legality['request']['params']>
): Promise<CardFormatsLegality> {
  const { cards, formats } = await getValidationData()
  const card = cards.find((candidate) => candidate.id === req.params.cardId)
  if (!card) {
    throw new HttpError(404, `Card with id ${req.params.cardId} doesn't exist.`)
  }
  return {
    card: card.id,
    formats: Object.fromEntries(formats.map((format) => [format.id, cardLegality(card, format)])),
  }
}
