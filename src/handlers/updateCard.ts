import { getCard, updateCard } from '../gateways/storage/index'
import { ValidatedRequest } from '../middlewares/validator'
import { Card } from '@5rdb/api'
import { validateCardInput } from './validators/validateCardInput'
import { cardBodySchema } from './validators/cardBodySchema'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: cardBodySchema,
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<Card> {
  const cardId = req.params.cardId
  // The id in the body used to win, so a request could update another card than its URL
  if (req.body.id !== cardId) {
    throw new HttpError(
      400,
      `The id in the body (${req.body.id}) is not ${cardId}. To change it, rename the card.`
    )
  }
  console.log('Update card ' + cardId)
  const existingCard = await getCard(cardId)
  if (!existingCard) {
    throw new HttpError(400, `Card with id ${cardId} doesn't exist.`)
  }
  const validationErrors = await validateCardInput(req.body)
  if (validationErrors.length > 0) {
    throw new HttpError(400, validationErrors)
  }

  const updated = await updateCard(req.body)
  if (!updated) {
    throw new HttpError(404, `Card with id ${cardId} doesn't exist.`)
  }
  return updated
}
