export class HttpError extends Error {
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
