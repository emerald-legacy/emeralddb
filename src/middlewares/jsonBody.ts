import express from 'express'
import type { NextFunction, Request, Response } from 'express'

// A pack with its cards, printings and traits: the largest, the Emerald Core Set, is 300 KB
const parsePackImport = express.json({ limit: '5mb' })
export const MAX_JSON_BODY_BYTES = 100 * 1024
const parseJson = express.json({ limit: MAX_JSON_BODY_BYTES })

// Only the (admin-only) pack import may be large, so nobody can make the server parse megabytes
export function jsonBody(req: Request, res: Response, next: NextFunction): void {
  const parse =
    req.method === 'POST' && req.path === '/api/packs/import' ? parsePackImport : parseJson
  parse(req, res, next)
}
