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
import * as Express from 'express'
import { Request } from 'express'

export async function handler(
  req: Request<Cycles$rotate['request']['params']>,
  res: Express.Response
): Promise<Cycle | undefined> {
  const cycle = await getCycle(req.params.id)
  if (!cycle) {
    res.sendStatus(404)
    return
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
