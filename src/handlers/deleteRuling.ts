import { getRuling, deleteRuling } from '../gateways/storage/index'
import { Request, Response } from 'express'
import { HttpError } from '../utils/HttpError'

export async function handler(req: Request<{ rulingId: string }>, res: Response): Promise<void> {
  const rulingId = Number.parseInt(req.params.rulingId)
  if (!rulingId || isNaN(rulingId)) {
    throw new HttpError(400, 'The ruling id must be a number')
  }
  const ruling = await getRuling(rulingId)
  if (!ruling) {
    throw new HttpError(404, `Ruling ${rulingId} doesn't exist.`)
  }
  await deleteRuling(rulingId)
  res.status(200).send()
}
