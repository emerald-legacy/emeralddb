import cors from 'cors'
import type { NextFunction, Request, Response } from 'express'

const allowAnyOrigin = cors()

// Jigoku validates decks from the browser
const PUBLIC_POSTS = ['/api/decklists/validate']

/**
 * CORS only for what other sites use: reads without a login, and the deck validation.
 * Writes and logged-in requests stay with EmeraldDB's own pages, which are on the same
 * origin and need no CORS. A request with a login (Authorization header) from another
 * origin needs a preflight, which gets no CORS headers, so the browser stops it.
 */
export function publicCors(req: Request, res: Response, next: NextFunction): void {
  const isPublic = req.method === 'GET' || req.method === 'HEAD' || PUBLIC_POSTS.includes(req.path)
  if (isPublic) {
    allowAnyOrigin(req, res, next)
    return
  }
  next()
}
