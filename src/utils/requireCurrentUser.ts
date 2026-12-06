import { Request } from 'express'
import { User } from '@5rdb/api'
import { getOrInsertDBUser } from '../gateways/storage'
import { getUserId } from './getUserId'

// Privacy: ownership checks compare `public_id`, never the Auth0 id
export async function requireCurrentUser(req: Request): Promise<User> {
  return getOrInsertDBUser(getUserId(req))
}
