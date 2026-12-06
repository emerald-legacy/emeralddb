import type { Request, Response } from 'express'

// Without it, unknown /api paths fall through to the client app: index.html with a 200
export function apiNotFound(req: Request, res: Response): void {
  res.status(404).json({ message: `No API endpoint for ${req.method} ${req.originalUrl}` })
}
