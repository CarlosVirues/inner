export const OFFLINE = "You're offline. Your message is still in the box; send it again when you're back online."

// Server errors are already written for people (daily limit, Claude down, refusal); only network failures need rewording.
export function friendlyError(error: unknown, online = globalThis.navigator?.onLine ?? true): string {
  const message = error instanceof Error ? error.message : String(error)
  if (!online || /network error|failed to fetch|load failed|networkerror/i.test(message)) return OFFLINE
  return message || 'Something went wrong. Try again.'
}
