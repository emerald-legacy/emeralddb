import { deleteCardInPack } from '../gateways/storage/index'
import type { Request, Response } from 'express'
import { CardInPacks$delete } from '@5rdb/api'

export async function handler(
  req: Request<CardInPacks$delete['request']['params']>,
  res: Response
): Promise<void> {
  await deleteCardInPack(req.params.cardId, req.params.packId)
  res.status(204).end()
}
