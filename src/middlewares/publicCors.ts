import cors from 'cors'
import type { NextFunction, Request, Response } from 'express'

const allowAnyOrigin = cors()

// Jigoku validates decks from the browser
const PUBLIC_POSTS = ['/api/decklists/validate']

// Writes and logged-in requests are for EmeraldDB's own same-origin pages only: from another
// origin, an Authorization header needs a preflight, which gets no CORS headers
export function publicCors(req: Request, res: Response, next: NextFunction): void {
  const isPublic = req.method === 'GET' || req.method === 'HEAD' || PUBLIC_POSTS.includes(req.path)
  if (isPublic) {
    allowAnyOrigin(req, res, next)
    return
  }
  next()
}
