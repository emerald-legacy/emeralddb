export class ApiError extends Error {
  constructor(
    /** 0 if there was no response (network failure) */
    readonly status: number,
    readonly body: unknown,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

function joinIfStrings(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value
  }
  if (Array.isArray(value) && value.length > 0) {
    return value.map(String).join(', ')
  }
  return undefined
}

/** For an ApiError, the server's message: text, a list or `{ message: string | string[] }` */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const { body } = error
    const fromBody =
      joinIfStrings(body) ??
      (typeof body === 'object' && body !== null && 'message' in body
        ? joinIfStrings(body.message)
        : undefined)
    return fromBody ?? error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'unknown error'
}
