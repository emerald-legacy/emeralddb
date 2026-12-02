import { getPack, insertOrUpdatePack } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Pack, Packs$create } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<Packs$create['request']['body']>({
    name: Joi.string().required(),
    position: Joi.number().required(),
    cycle_id: Joi.string().required(),
    publisher_id: Joi.string().allow('', null),
    released_at: Joi.date().allow(null),
    rotated: Joi.boolean().allow(null),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Packs$create['request']['params']>
): Promise<Pack> {
  await insertOrUpdatePack({ ...req.body, id: req.params.id })
  const pack = await getPack(req.params.id)
  if (!pack) {
    throw new HttpError(500, `Pack ${req.params.id} was not saved`)
  }
  return pack
}
