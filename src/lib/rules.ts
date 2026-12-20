export const MAX_LINKS = 20
export const MAX_URL_LENGTH = 2048
export const MIN_ALIAS = 3
export const MAX_ALIAS = 32

/** Codes that would collide with the app's own routes or look official. */
export const RESERVED = ['admin', 'api', 'r', 'new', 'links', 'login', 'logout', 'help', 'about', 'stats', 'static', 'assets', 'index']

export type RuleError = 'urlEmpty' | 'urlInvalid' | 'urlScheme' | 'urlCredentials' | 'urlTooLong' | 'urlSelf' | 'aliasInvalid' | 'aliasLength' | 'aliasReserved'

const ALIAS = /^[a-z0-9][a-z0-9_-]*$/

/** Aliases are case-insensitive: they are stored lower case. */
export const normaliseAlias = (alias: string) => alias.trim().toLowerCase()

export function validateAlias(alias: string): RuleError | null {
  const a = normaliseAlias(alias)
  if (a.length < MIN_ALIAS || a.length > MAX_ALIAS) return 'aliasLength'
  if (!ALIAS.test(a)) return 'aliasInvalid'
  if (RESERVED.includes(a)) return 'aliasReserved'
  return null
}

export interface UrlCheck {
  error: RuleError | null
  /** The cleaned-up address to store, when there is no error. */
  url?: string
}

function hasControlOrSpace(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c <= 0x20 || c === 0x7f) return true
  }
  return false
}

/**
 * Accepts only absolute http(s) addresses. Refuses other schemes (javascript:, data:, file:…), embedded
 * credentials (https://user:pass@host), and links back to the host that serves this app (`selfHost`),
 * which would loop. A missing scheme is not guessed: it is reported.
 */
export function checkUrl(input: string, selfHost?: string): UrlCheck {
  const text = input.trim()
  if (text === '') return { error: 'urlEmpty' }
  if (text.length > MAX_URL_LENGTH) return { error: 'urlTooLong' }
  if (hasControlOrSpace(text)) return { error: 'urlInvalid' }
  let parsed: URL
  try {
    parsed = new URL(text)
  } catch {
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(text)?.[1].toLowerCase()
    return { error: scheme && scheme !== 'http' && scheme !== 'https' ? 'urlScheme' : 'urlInvalid' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { error: 'urlScheme' }
  if (parsed.username !== '' || parsed.password !== '') return { error: 'urlCredentials' }
  if (parsed.hostname === '') return { error: 'urlInvalid' }
  if (selfHost && parsed.hostname.toLowerCase() === selfHost.toLowerCase()) return { error: 'urlSelf' }
  if (parsed.href.length > MAX_URL_LENGTH) return { error: 'urlTooLong' }
  return { error: null, url: parsed.href }
}

// No 0/o/1/l/i: codes are read aloud and typed by hand.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

/** A random 6-character code. `random` is injectable for tests; it must fill the array with random bytes. */
export function generateCode(random: (bytes: Uint8Array<ArrayBuffer>) => void = (b) => void crypto.getRandomValues(b), length = 6): string {
  const bytes = new Uint8Array(new ArrayBuffer(length))
  let out = ''
  // Rejection sampling: 31 symbols do not divide 256, so bytes above the last full multiple are skipped.
  const limit = 256 - (256 % ALPHABET.length)
  while (out.length < length) {
    random(bytes)
    for (const b of bytes) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length]
    }
  }
  return out
}

/** The 7 calendar days ending on `today` (UTC), oldest first. */
export function lastSevenDays(today: Date): string[] {
  return Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (6 - i))).toISOString().slice(0, 10))
}
