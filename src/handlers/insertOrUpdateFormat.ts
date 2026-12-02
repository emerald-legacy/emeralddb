import { insertOrUpdateFormat } from '../gateways/storage'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Format, Formats$insertOrUpdate } from '@5rdb/api'

export const schema = {
  body: Joi.object<Formats$insertOrUpdate['request']['body']>({
    name: Joi.string().required(),
    legal_packs: Joi.array().items(Joi.string()).allow(null),
    supported: Joi.boolean().required(),
    position: Joi.number().required(),
    maintainer: Joi.string().allow('', null),
    description: Joi.string().allow('', null),
    info_link: Joi.string().allow('', null),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Formats$insertOrUpdate['request']['params']>
): Promise<Format> {
  return insertOrUpdateFormat({ ...req.body, id: req.params.id })
}
