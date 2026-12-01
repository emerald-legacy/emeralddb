import type { Auth0User } from './auth'

declare global {
  namespace Express {
    interface Request {
      auth?: Auth0User
    }
  }
}

export {}
