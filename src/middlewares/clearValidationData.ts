import type { NextFunction, Request, Response } from 'express'
import { clearValidationData } from '../handlers/validators/validationData'

// '/cards' also covers '/cards-in-packs'
const CARD_DATA_PATHS = ['/cards', '/packs', '/cycles', '/formats']

export function clearValidationDataAfterWrites(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.method !== 'GET' && CARD_DATA_PATHS.some((path) => req.path.startsWith(path))) {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        clearValidationData()
      }
    })
  }
  next()
}
