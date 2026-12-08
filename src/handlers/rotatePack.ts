import {
  getAllCardsInPack,
  getAllFormats,
  getPack,
  inTransaction,
  insertOrUpdateCardInPack,
  insertOrUpdateFormat,
  insertOrUpdatePack,
} from '../gateways/storage/index'
import { Pack, Pack$rotate } from '@5rdb/api'
import { Request } from 'express'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<Pack$rotate['request']['params']>): Promise<Pack> {
  const pack = await getPack(req.params.id)
  if (!pack) {
    throw new HttpError(404, `Pack ${req.params.id} doesn't exist.`)
  }
  const rotatedPack = { ...pack, rotated: true }
  await inTransaction(async () => {
    const cardsInPack = await getAllCardsInPack(pack.id)
    await Promise.all(
      cardsInPack.map((cardInPack) => insertOrUpdateCardInPack({ ...cardInPack, rotated: true }))
    )
    await insertOrUpdatePack(rotatedPack)

    const formats = await getAllFormats()
    for (const format of formats) {
      if (format.uses_rotation && format.legal_packs?.includes(pack.id)) {
        const legalPacks = format.legal_packs.filter((packId) => packId !== pack.id)
        await insertOrUpdateFormat({ ...format, legal_packs: legalPacks })
      }
    }
  })
  return rotatedPack
}
