import { insertOrUpdateTrait } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Traits$insertOrUpdate, Trait } from '@5rdb/api'

export const schema = {
  body: Joi.object<Traits$insertOrUpdate['request']['body']>({
    name: Joi.string().required(),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Traits$insertOrUpdate['request']['params']>
): Promise<Trait> {
  return insertOrUpdateTrait({ ...req.body, id: req.params.id })
}
