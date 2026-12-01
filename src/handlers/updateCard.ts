import { getCard, updateCard } from '../gateways/storage/index'
import { ValidatedRequest } from '../middlewares/validator'
import { Card, Cards$update } from '@5rdb/api'
import { validateCardInput } from './validators/validateCardInput'
import { cardFieldsSchema } from './validators/cardBodySchema'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: cardFieldsSchema,
}

export async function handler(
  req: ValidatedRequest<typeof schema, Cards$update['request']['params']>
): Promise<Card> {
  const card = { ...req.body, id: req.params.cardId }
  console.log('Update card ' + card.id)
  const existingCard = await getCard(card.id)
  if (!existingCard) {
    throw new HttpError(400, `Card with id ${card.id} doesn't exist.`)
  }
  const validationErrors = await validateCardInput(card)
  if (validationErrors.length > 0) {
    throw new HttpError(400, validationErrors)
  }

  const updated = await updateCard(card)
  if (!updated) {
    throw new HttpError(404, `Card with id ${card.id} doesn't exist.`)
  }
  return updated
}
