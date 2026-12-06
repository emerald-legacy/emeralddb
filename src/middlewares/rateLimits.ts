import { rateLimit } from 'express-rate-limit'
import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { HttpError } from '../utils/HttpError'

export interface Limits {
  reads: number
  validations: number
  writes: number
}

// Far above normal use, also for several players behind one address (a tournament venue):
// the limits stop floods, not users. Jigoku validates on every deck change.
export const DEFAULT_LIMITS: Limits = { reads: 1000, validations: 300, writes: 100 }

function tooManyRequests(_req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(429, 'Too many requests, please try again in a minute'))
}

function limiter(limit: number): RequestHandler {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: tooManyRequests,
  })
}

// Validations get their own limit: public, and the most expensive request without a login
export function rateLimits(limits: Limits = DEFAULT_LIMITS): RequestHandler {
  const reads = limiter(limits.reads)
  const validations = limiter(limits.validations)
  const writes = limiter(limits.writes)
  return (req, res, next) => {
    if (req.path === '/decklists/validate') {
      validations(req, res, next)
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      reads(req, res, next)
    } else {
      writes(req, res, next)
    }
  }
}
