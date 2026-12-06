// Earlier versions stored the token here; it's only removed
const LEGACY_TOKEN_KEY = '5RDB_Token'

export function removeLegacyToken(): void {
  try {
    window.localStorage.removeItem(LEGACY_TOKEN_KEY)
  } catch {
    // Storage can be blocked
  }
}
