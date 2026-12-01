import { insertOrUpdateCardInPack } from '../gateways/storage'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { CardInPacks$insertOrUpdate, CardInPack } from '@5rdb/api'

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
  return insertOrUpdateCardInPack({
    ...req.body,
    card_id: req.params.cardId,
    pack_id: req.params.packId,
  })
}
