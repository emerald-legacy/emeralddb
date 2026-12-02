/**
 * An error with an HTTP status code. Passed to `next()` (or thrown in a handler
 * wrapped in `asyncHandler`), `errorHandler` responds with `status` and the message.
 * A list of messages, like validation errors, is sent as a list, as `validate()` does.
 */
export class HttpError extends Error {
  /** The messages, if there's a list of them */
  readonly messages: string[] | undefined

  constructor(
    readonly status: number,
    message?: string | string[]
  ) {
    super(Array.isArray(message) ? message.join(', ') : message)
    this.name = 'HttpError'
    this.messages = Array.isArray(message) ? message : undefined
  }
}
