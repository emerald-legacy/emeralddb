import express from 'express'
import type { NextFunction, Request, Response } from 'express'

// A pack with its cards, printings and traits: the largest, the Emerald Core Set, is 300 KB
const parsePackImport = express.json({ limit: '5mb' })
// Decks, cards, comments: far below this
const parseJson = express.json({ limit: '100kb' })

/**
 * Parses JSON bodies. Only the pack import (admins only) may be large; for everything else,
 * a larger body is a 413 before it's read, so nobody can make the server parse megabytes.
 */
export function jsonBody(req: Request, res: Response, next: NextFunction): void {
  const parse =
    req.method === 'PUT' && req.path === '/api/packs/import' ? parsePackImport : parseJson
  parse(req, res, next)
}
