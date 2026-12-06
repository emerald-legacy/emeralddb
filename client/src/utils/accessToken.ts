const LOGIN_REQUIRED_ERRORS = [
  'login_required',
  'consent_required',
  'missing_refresh_token',
  'invalid_grant',
]

export function isLoginRequired(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof error.error === 'string' &&
    LOGIN_REQUIRED_ERRORS.includes(error.error)
  )
}

type AccessTokenGetter = () => Promise<string | undefined>

let accessTokenGetter: AccessTokenGetter | undefined
let markReady: () => void = () => {}
const ready = new Promise<void>((resolve) => {
  markReady = resolve
})

export function setAccessTokenGetter(getter: AccessTokenGetter): void {
  accessTokenGetter = getter
  markReady()
}

// Auth0 caches and renews the token, so it's never kept outside Auth0. Requests that
// start before Auth0 is set up wait for it.
export async function getAccessToken(): Promise<string | undefined> {
  await ready
  if (!accessTokenGetter) {
    throw new Error('Auth0 is not set up')
  }
  return accessTokenGetter()
}
