import { STATUS_CODES } from 'http'
import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../utils/HttpError'

// The status of an HttpError, of express-jwt's UnauthorizedError or of a body-parser error
function statusOf(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const { status } = error
    if (typeof status === 'number' && status >= 400 && status < 600) {
      return status
    }
  }
  return 500
}

// 5xx get a generic message, so stack traces and internals never reach the client
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(error)
    return
  }
  const status = statusOf(error)
  if (status >= 500) {
    console.error('API error:', error)
  }
  if (status < 500 && error instanceof HttpError && error.messages) {
    res.status(status).json({ message: error.messages })
    return
  }
  const ownMessage = status < 500 && error instanceof Error ? error.message : ''
  res.status(status).json({ message: ownMessage || STATUS_CODES[status] || 'Error' })
}
