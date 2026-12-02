import { getCard, insertOrUpdateCard } from '../gateways/storage/index'
import { ValidatedRequest } from '../middlewares/validator'
import { Card } from '@5rdb/api'
import { validateCardInput } from './validators/validateCardInput'
import { cardBodySchema } from './validators/cardBodySchema'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: cardBodySchema,
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<Card> {
  console.log('Create card ' + req.body.id)
  const existingCard = await getCard(req.body.id)
  if (existingCard?.id === req.body.id) {
    throw new HttpError(400, `Card with id ${req.body.id} already exists!`)
  }
  const validationErrors = await validateCardInput(req.body)
  if (validationErrors.length > 0) {
    throw new HttpError(400, validationErrors)
  }
  return insertOrUpdateCard(req.body)
}
