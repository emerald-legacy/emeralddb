import { getRuling, insertOrUpdateRulingWithExistingId } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Ruling, Ruling$update } from '@5rdb/api'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<Ruling$update['request']['body']>({
    id: Joi.number().required(),
    card_id: Joi.string().required(),
    text: Joi.string().required(),
    source: Joi.string().allow('', null),
    link: Joi.string().allow('', null),
  }),
}

export async function handler(
  req: ValidatedRequest<typeof schema, Ruling$update['request']['params']>
): Promise<Ruling> {
  if (String(req.body.id) !== req.params.rulingId) {
    throw new HttpError(400, 'The ruling id in the URL and in the body differ')
  }
  // Without this check the upsert below would create a ruling under an unknown id
  const ruling = await getRuling(req.body.id)
  if (!ruling) {
    throw new HttpError(404, `Ruling ${req.body.id} doesn't exist.`)
  }
  return insertOrUpdateRulingWithExistingId(req.body)
}
