import {
  getAllCardsInPack,
  getAllPacks,
  getCycle,
  inTransaction,
  insertOrUpdateCardInPack,
  insertOrUpdateCycle,
  insertOrUpdatePack,
} from '../gateways/storage/index'
import { Cycles$rotate, Cycle } from '@5rdb/api'
import { Request } from 'express'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<Cycles$rotate['request']['params']>): Promise<Cycle> {
  const cycle = await getCycle(req.params.id)
  if (!cycle) {
    throw new HttpError(404, `Cycle ${req.params.id} doesn't exist.`)
  }
  const rotatedCycle = { ...cycle, rotated: true }
  // All or nothing: the printings, packs and cycle agree on the rotation
  await inTransaction(async () => {
    const packsInCycle = (await getAllPacks()).filter((pack) => pack.cycle_id === cycle.id)
    await Promise.all(
      packsInCycle.map(async (pack) => {
        const cardsInPack = await getAllCardsInPack(pack.id)
        await Promise.all(
          cardsInPack.map((cardInPack) =>
            insertOrUpdateCardInPack({ ...cardInPack, rotated: true })
          )
        )
        await insertOrUpdatePack({ ...pack, rotated: true })
      })
    )
    await insertOrUpdateCycle(rotatedCycle)
  })
  return rotatedCycle
}
