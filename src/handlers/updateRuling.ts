import { getRuling, insertOrUpdateRulingWithExistingId } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Ruling, Ruling$update } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<Ruling$update['request']['body']>({
    card_id: Joi.string().required(),
    text: Joi.string().required(),
    source: Joi.string().allow('', null),
    link: Joi.string().allow('', null),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Ruling$update['request']['params']>
): Promise<Ruling> {
  const id = Number(req.params.rulingId)
  // Without this check the upsert below would create a ruling under an unknown id
  const ruling = Number.isInteger(id) ? await getRuling(id) : undefined
  if (!ruling) {
    throw new HttpError(404, `Ruling ${req.params.rulingId} doesn't exist.`)
  }
  return insertOrUpdateRulingWithExistingId({ ...req.body, id })
}
