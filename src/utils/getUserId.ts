import { Request } from 'express'
import { HttpError } from './HttpError'

export function getUserId(req: Request): string {
  const sub = req.auth?.sub
  if (!sub) {
    throw new HttpError(401)
  }
  return sub
}
