import type { Request, Response } from 'express'
import { Traits$delete } from '@5rdb/api'
import { deleteTrait } from '../gateways/storage/private/trait'

export async function handler(
  req: Request<Traits$delete['request']['params']>,
  res: Response
): Promise<void> {
  await deleteTrait(req.params.id)
  res.status(204).end()
}
