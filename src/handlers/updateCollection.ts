import Joi from 'joi'
import type { Collection, Collection$update } from '@5rdb/api'
import {
  acknowledgePacks,
  inTransaction,
  markCollectionSaved,
  replaceOwnedPacks,
} from '../gateways/storage'
import { ValidatedRequest } from '../middlewares/validator'
import { maxQuantity } from '../utils/collection'
import { HttpError } from '../utils/HttpError'
import { requireCurrentUser } from '../utils/requireCurrentUser'
import { currentOwnablePacks, loadCollection } from './getCollection'

export const schema = {
  body: Joi.object<Collection$update['request']['body']>({
    packs: Joi.array()
      .items(
        Joi.object({
          pack_id: Joi.string().required(),
          quantity: Joi.number().integer().min(1).max(3).required(),
        })
      )
      .unique('pack_id')
      .max(500)
      .required(),
  }),
}

export async function handler(req: ValidatedRequest<typeof schema>): Promise<Collection> {
  const user = await requireCurrentUser(req)
  const ownableIds = (await currentOwnablePacks()).map((pack) => pack.id)
  const errors = req.body.packs.flatMap((pack) => {
    if (!ownableIds.includes(pack.pack_id)) {
      return [`${pack.pack_id} is not a pack that can be owned`]
    }
    const max = maxQuantity(pack.pack_id)
    return pack.quantity > max ? [`${pack.pack_id} can be owned at most ${max} times`] : []
  })
  if (errors.length > 0) {
    throw new HttpError(400, errors)
  }
  await inTransaction(async () => {
    await replaceOwnedPacks(user.public_id, req.body.packs)
    await markCollectionSaved(user.public_id, new Date())
    await acknowledgePacks(user.public_id, ownableIds)
  })
  return loadCollection(user.public_id)
}
