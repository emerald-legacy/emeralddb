import Joi from 'joi'
import type { Collection, Collection$acknowledge } from '@5rdb/api'
import { acknowledgePacks } from '../gateways/storage'
import { ValidatedRequest } from '../middlewares/validator'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { currentOwnablePacks, loadCollection } from './getCollection'

export const schema = {
  body: Joi.object<Collection$acknowledge['request']['body']>({
    pack_ids: Joi.array().items(Joi.string()).unique().max(500).required(),
  }),
}

// Ids that aren't ownable (any more) are left out: the pack may have been deleted since the
// player saw it
export async function handler(req: ValidatedRequest<typeof schema>): Promise<Collection> {
  const user = await requireCurrentUser(req)
  const ownableIds = new Set((await currentOwnablePacks()).map((pack) => pack.id))
  await acknowledgePacks(
    user.public_id,
    req.body.pack_ids.filter((id) => ownableIds.has(id))
  )
  return loadCollection(user.public_id)
}
