import type {
  CardInPacks$delete,
  Collection$acknowledge,
  Collection$get,
  Collection$update,
  CardInPacks$insertOrUpdate,
  Cards$create,
  Cards$delete,
  Cards$find,
  Cards$legality,
  Cards$findAll,
  Cards$rename,
  Cards$update,
  Config$auth0,
  Config$betaUrl,
  Cycles$create,
  Cycles$findAll,
  Cycles$rotate,
  DecklistComments$create,
  DecklistComments$delete,
  DecklistComments$findForDecklist,
  DecklistComments$update,
  Decklists$create,
  Decklists$delete,
  Decklists$find,
  Decklists$findAllPublished,
  Decklists$publish,
  Decklists$unpublish,
  Decklists$validate,
  Decks$create,
  Decks$delete,
  Decks$find,
  Decks$findForUser,
  Formats$findAll,
  Formats$legality,
  Formats$insertOrUpdate,
  Formats$delete,
  Pack$import,
  Pack$rotate,
  Packs$create,
  Packs$findAll,
  Ruling$create,
  Ruling$delete,
  Ruling$update,
  Statistics$find,
  Traits$delete,
  Traits$findAll,
  Traits$insertOrUpdate,
  Users$me,
  Users$update,
} from '@5rdb/api'
import { ApiError } from './apiError'
import { getAccessToken, isLoginRequired } from './utils/accessToken'

export { ApiError, errorMessage } from './apiError'

const BASE_URL = '/api'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

interface EndpointContract {
  request?: { params?: object; query?: object; body?: unknown }
  response?: unknown
}

type RequestOf<RequestContract> = (RequestContract extends { params: infer Params }
  ? Params
  : object) &
  ('query' extends keyof RequestContract
    ? { query?: RequestContract['query' & keyof RequestContract] }
    : object) &
  (RequestContract extends { body: infer Body } ? { body: Body } : object)
type RequestArgs<Contract extends EndpointContract> = Contract extends {
  request: infer RequestContract
}
  ? [request: RequestOf<RequestContract>]
  : []
type ResponseOf<Contract extends EndpointContract> = Contract extends {
  response: infer ResponseBody
}
  ? ResponseBody
  : void

export interface ApiResponse<Data> {
  data: () => Data
  status: () => number
}

function createResponse<Data>(data: Data, status: number): ApiResponse<Data> {
  return {
    data: () => data,
    status: () => status,
  }
}

// Falls back to plain text: not every error response is JSON
async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function buildRequest(path: string, request: unknown): { path: string; body: unknown } {
  if (typeof request !== 'object' || request === null) {
    return { path, body: undefined }
  }
  let result = path
  let body: unknown = undefined
  const query = new URLSearchParams()
  const entries: [string, unknown][] = Object.entries(request)
  for (const [key, value] of entries) {
    if (key === 'body') {
      body = value
    } else if (key === 'query') {
      if (typeof value === 'object' && value !== null) {
        const parameters: [string, unknown][] = Object.entries(value)
        for (const [name, parameter] of parameters) {
          if (parameter !== undefined) {
            query.set(name, String(parameter))
          }
        }
      }
    } else {
      result = result.replace(`{${key}}`, String(value))
    }
  }
  const queryString = query.toString()
  return { path: queryString ? `${result}?${queryString}` : result, body }
}

// Fails like the server would: a 401 without a login, a network failure if Auth0 is unreachable
async function authorization(): Promise<string> {
  let token: string | undefined
  try {
    token = await getAccessToken()
  } catch (error) {
    console.error('Could not get an access token:', error)
    if (!isLoginRequired(error)) {
      throw new ApiError(0, undefined, 'Could not renew your login, please try again.')
    }
  }
  if (!token) {
    throw new ApiError(401, undefined, 'You are not logged in anymore. Please log in again.')
  }
  return `Bearer ${token}`
}

async function getHeaders(withAuth: boolean, hasBody: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json'
  }
  if (withAuth) {
    headers.Authorization = await authorization()
  }
  return headers
}

async function apiCall<ResponseBody>(
  method: Method,
  path: string,
  request: unknown,
  withAuth: boolean
): Promise<ApiResponse<ResponseBody>> {
  const { path: filledPath, body } = buildRequest(path, request)
  const url = BASE_URL + filledPath
  const hasBody = body !== undefined && method !== 'GET'

  const headers = await getHeaders(withAuth, hasBody)
  let response: Response
  let data: unknown
  try {
    response = await fetch(url, {
      method,
      headers,
      body: hasBody ? JSON.stringify(body) : undefined,
    })
    data = await parseBody(response)
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'An error occurred'
    throw new ApiError(0, undefined, message)
  }

  if (!response.ok) {
    throw new ApiError(response.status, data, `Request failed with status code ${response.status}`)
  }
  // The trust boundary: the response isn't validated, the @5rdb/api contract is trusted
  return createResponse(data as ResponseBody, response.status)
}

function endpoint<Contract extends EndpointContract>(
  method: Method,
  path: string,
  withAuth = false
) {
  return (...args: RequestArgs<Contract>): Promise<ApiResponse<ResponseOf<Contract>>> =>
    apiCall<ResponseOf<Contract>>(method, path, args[0], withAuth)
}

// The browser caches API GET responses for a minute; cache: 'reload' replaces them.
// Call it after a change for the affected paths, before invalidating their queries.
// Never rejects: the change has already succeeded, a failed refresh isn't an error for the user.
export async function refreshCache(...paths: string[]): Promise<void> {
  const results = await Promise.allSettled(
    paths.map((path) => fetch(`/api${path}`, { cache: 'reload' }))
  )
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.warn(`Could not refresh cached response for /api${paths[index]}`, result.reason)
    }
  })
}

// Public API resources
export const publicApi = {
  Card: {
    findAll: endpoint<Cards$findAll>('GET', '/cards'),
    find: endpoint<Cards$find>('GET', '/cards/{cardId}'),
    legality: endpoint<Cards$legality>('GET', '/cards/{cardId}/legality'),
  },
  Pack: {
    findAll: endpoint<Packs$findAll>('GET', '/packs'),
  },
  Cycle: {
    findAll: endpoint<Cycles$findAll>('GET', '/cycles'),
  },
  Format: {
    findAll: endpoint<Formats$findAll>('GET', '/formats'),
    legality: endpoint<Formats$legality>('GET', '/formats/{formatId}/legality'),
  },
  Trait: {
    findAll: endpoint<Traits$findAll>('GET', '/traits'),
  },
  Statistics: {
    find: endpoint<Statistics$find>('GET', '/statistics'),
  },
  Auth0: {
    get: endpoint<Config$auth0>('GET', '/auth0'),
  },
  Deck: {
    find: endpoint<Decks$find>('GET', '/decks/{deckId}'),
  },
  Decklist: {
    find: endpoint<Decklists$find>('GET', '/decklists/{decklistId}'),
    findPublished: endpoint<Decklists$findAllPublished>('GET', '/decklists'),
    validate: endpoint<Decklists$validate>('POST', '/decklists/validate'),
    findComments: endpoint<DecklistComments$findForDecklist>(
      'GET',
      '/decklists/{decklistId}/comments'
    ),
  },
}

// Private API resources (with authentication)
export const privateApi = {
  Beta: {
    url: endpoint<Config$betaUrl>('GET', '/beta-url', true),
  },
  User: {
    current: endpoint<Users$me>('GET', '/users/me', true),
    update: endpoint<Users$update>('PUT', '/users/me', true),
  },
  Collection: {
    get: endpoint<Collection$get>('GET', '/users/me/collection', true),
    update: endpoint<Collection$update>('PUT', '/users/me/collection', true),
    acknowledge: endpoint<Collection$acknowledge>('POST', '/users/me/collection/acknowledge', true),
  },
  Card: {
    update: endpoint<Cards$update>('PUT', '/cards/{cardId}', true),
    create: endpoint<Cards$create>('POST', '/cards', true),
    delete: endpoint<Cards$delete>('DELETE', '/cards/{cardId}', true),
    rename: endpoint<Cards$rename>('POST', '/cards/{cardId}/rename', true),
  },
  Ruling: {
    create: endpoint<Ruling$create>('POST', '/rulings', true),
    update: endpoint<Ruling$update>('PUT', '/rulings/{rulingId}', true),
    delete: endpoint<Ruling$delete>('DELETE', '/rulings/{rulingId}', true),
  },
  Decklist: {
    create: endpoint<Decklists$create>('PUT', '/decklists/{decklistId}', true),
    publish: endpoint<Decklists$publish>('POST', '/decklists/{decklistId}/publish', true),
    unpublish: endpoint<Decklists$unpublish>('POST', '/decklists/{decklistId}/unpublish', true),
    delete: endpoint<Decklists$delete>('DELETE', '/decklists/{decklistId}', true),
  },
  Deck: {
    findForUser: endpoint<Decks$findForUser>('GET', '/users/me/decks', true),
    create: endpoint<Decks$create>('PUT', '/decks/{deckId}', true),
    delete: endpoint<Decks$delete>('DELETE', '/decks/{deckId}', true),
  },
  Pack: {
    save: endpoint<Packs$create>('PUT', '/packs/{id}', true),
    import: endpoint<Pack$import>('POST', '/packs/import', true),
    rotate: endpoint<Pack$rotate>('POST', '/packs/{id}/rotate', true),
  },
  Cycle: {
    save: endpoint<Cycles$create>('PUT', '/cycles/{id}', true),
    rotate: endpoint<Cycles$rotate>('POST', '/cycles/{id}/rotate', true),
  },
  CardInPack: {
    update: endpoint<CardInPacks$insertOrUpdate>('PUT', '/cards/{cardId}/printings/{packId}', true),
    delete: endpoint<CardInPacks$delete>('DELETE', '/cards/{cardId}/printings/{packId}', true),
  },
  Format: {
    update: endpoint<Formats$insertOrUpdate>('PUT', '/formats/{id}', true),
    delete: endpoint<Formats$delete>('DELETE', '/formats/{id}', true),
  },
  Comment: {
    create: endpoint<DecklistComments$create>('POST', '/decklists/{decklistId}/comments', true),
    update: endpoint<DecklistComments$update>('PUT', '/comments/{id}', true),
    delete: endpoint<DecklistComments$delete>('DELETE', '/comments/{id}', true),
  },
  Trait: {
    update: endpoint<Traits$insertOrUpdate>('PUT', '/traits/{id}', true),
    delete: endpoint<Traits$delete>('DELETE', '/traits/{id}', true),
  },
}
