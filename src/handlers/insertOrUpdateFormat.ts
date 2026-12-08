import { insertOrUpdateFormat } from '../gateways/storage'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Format, Formats$insertOrUpdate } from '@5rdb/api'
import { CARD_TYPES } from '../model/enums'

export const schema = {
  body: Joi.object<Formats$insertOrUpdate['request']['body']>({
    name: Joi.string().required(),
    legal_packs: Joi.array().items(Joi.string()).allow(null),
    supported: Joi.boolean().required(),
    position: Joi.number().required(),
    maintainer: Joi.string().allow('', null),
    description: Joi.string().allow('', null),
    info_link: Joi.string().allow('', null),
    deck_minimum: Joi.number().integer().min(1).required(),
    deck_maximum: Joi.number().integer().min(Joi.ref('deck_minimum')).required(),
    max_copies: Joi.number().integer().min(1).required(),
    card_types: Joi.array()
      .items(Joi.string().valid(...CARD_TYPES))
      .unique()
      .allow(null),
    fixed_influence: Joi.number().integer().min(0).allow(null),
    rally_raises_minimum: Joi.boolean().required(),
    rally_raises_maximum: Joi.boolean().required(),
    uses_rotation: Joi.boolean().required(),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Formats$insertOrUpdate['request']['params']>
): Promise<Format> {
  return insertOrUpdateFormat({ ...req.body, id: req.params.id })
}
