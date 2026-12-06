import { getCard, getPack, insertOrUpdateCardInPack } from '../gateways/storage'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { CardInPacks$insertOrUpdate, CardInPack } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<CardInPacks$insertOrUpdate['request']['body']>({
    flavor: Joi.string().allow('', null),
    illustrator: Joi.string().allow('', null),
    image_url: Joi.string().allow('', null),
    position: Joi.string().allow('', null),
    quantity: Joi.number().integer().min(0).allow(null),
    rotated: Joi.boolean().required(),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, CardInPacks$insertOrUpdate['request']['params']>
): Promise<CardInPack> {
  const { cardId, packId } = req.params
  if (!(await getCard(cardId))) {
    throw new HttpError(404, `Card with id ${cardId} doesn't exist.`)
  }
  if (!(await getPack(packId))) {
    throw new HttpError(404, `Pack with id ${packId} doesn't exist.`)
  }
  return insertOrUpdateCardInPack({
    ...req.body,
    card_id: cardId,
    pack_id: packId,
  })
}
