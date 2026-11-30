import { updateUser } from '../gateways/storage/index'
import Joi from 'joi'
import { ValidatedRequest } from '../middlewares/validator'
import { Users$update, User } from '@5rdb/api'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { HttpError } from '../utils/HttpError'

export const schema = {
  body: Joi.object<Users$update['request']['body']>({
    name: Joi.string().required(),
  }),
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<User> {
  const dbUser = await requireCurrentUser(req)
  const updated = await updateUser({ id: dbUser.id, name: req.body.name })
  // Deleted in the meantime
  if (!updated) {
    throw new HttpError(404, 'The user does not exist')
  }
  return updated
}
