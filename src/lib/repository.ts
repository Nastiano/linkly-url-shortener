import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkUrl, generateCode, lastSevenDays, MAX_LINKS, normaliseAlias, validateAlias, type RuleError } from './rules.ts'
import type { Link } from './types.ts'

export interface Repository {
  readonly mode: 'supabase' | 'local'
  start(): Promise<void>
  links(): Promise<Link[]>
  /** `alias` empty means "generate a code". */
  create(url: string, alias: string): Promise<Link>
  updateUrl(id: string, url: string): Promise<void>
  setActive(id: string, active: boolean): Promise<void>
  remove(id: string): Promise<void>
  /** The destination for a code, counting one click. Null when the code is unknown or switched off. */
  resolve(code: string): Promise<string | null>
}

export class ValidationError extends Error {
  readonly code: RuleError | 'aliasTaken'
  constructor(code: RuleError | 'aliasTaken') {
    super(code)
    this.code = code
  }
}

export class LimitError extends Error {
  constructor() {
    super('limit')
  }
}

export class NotFoundError extends Error {
  constructor() {
    super('not_found')
  }
}

const selfHost = () => (typeof window === 'undefined' ? undefined : window.location.hostname)

function cleanUrl(input: string, host: string | undefined): string {
  const result = checkUrl(input, host)
  if (result.error || !result.url) throw new ValidationError(result.error ?? 'urlInvalid')
  return result.url
}

// ---------- Local mode ----------

const KEY = 'linkly.data.v1'

interface Stored {
  id: string
  code: string
  url: string
  active: boolean
  createdAt: string
  /** day (UTC) → clicks, kept for the last 30 days only */
  days: Record<string, number>
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readStored(v: unknown): Stored | null {
  if (!isObject(v) || typeof v.id !== 'string' || typeof v.code !== 'string' || typeof v.url !== 'string') return null
  if (validateAlias(v.code) || checkUrl(v.url).error) return null
  const days: Record<string, number> = {}
  if (isObject(v.days)) for (const [d, n] of Object.entries(v.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isSafeInteger(n) && (n as number) > 0) days[d] = n as number
  return { id: v.id, code: v.code, url: v.url, active: v.active !== false, createdAt: typeof v.createdAt === 'string' ? v.createdAt : '', days }
}

/** Local mode: links live in this browser, and clicks count only visits made from this same browser. */
export class LocalRepository implements Repository {
  readonly mode = 'local' as const
  private readonly storage: Storage
  private readonly now: () => number
  private readonly newId: () => string
  private readonly code: () => string
  private readonly host: string | undefined

  constructor(storage: Storage, options: { now?: () => number; newId?: () => string; code?: () => string; host?: string } = {}) {
    this.storage = storage
    this.now = options.now ?? Date.now
    this.newId = options.newId ?? (() => crypto.randomUUID())
    this.code = options.code ?? (() => generateCode())
    this.host = 'host' in options ? options.host : selfHost()
  }

  private load(): Stored[] {
    try {
      const raw = JSON.parse(this.storage.getItem(KEY) ?? '[]') as unknown
      return (Array.isArray(raw) ? raw : []).map(readStored).filter((s): s is Stored => s !== null).slice(0, MAX_LINKS)
    } catch {
      return []
    }
  }

  private save(all: Stored[]) {
    this.storage.setItem(KEY, JSON.stringify(all))
  }

  private view(s: Stored): Link {
    const days = lastSevenDays(new Date(this.now()))
    return {
      id: s.id, code: s.code, url: s.url, active: s.active, createdAt: s.createdAt,
      clicks: Object.values(s.days).reduce((a, b) => a + b, 0),
      last7: days.map((day) => ({ day, clicks: s.days[day] ?? 0 })),
    }
  }

  async start() {}

  async links() {
    return this.load().map((s) => this.view(s)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async create(url: string, alias: string) {
    const clean = cleanUrl(url, this.host)
    const all = this.load()
    if (all.length >= MAX_LINKS) throw new LimitError()
    let code = normaliseAlias(alias)
    if (code !== '') {
      const problem = validateAlias(code)
      if (problem) throw new ValidationError(problem)
      if (all.some((s) => s.code === code)) throw new ValidationError('aliasTaken')
    } else {
      do code = this.code()
      while (all.some((s) => s.code === code))
    }
    const stored: Stored = { id: this.newId(), code, url: clean, active: true, createdAt: new Date(this.now()).toISOString(), days: {} }
    this.save([...all, stored])
    return this.view(stored)
  }

  private change(id: string, edit: (s: Stored) => Stored) {
    const all = this.load()
    if (!all.some((s) => s.id === id)) throw new NotFoundError()
    this.save(all.map((s) => (s.id === id ? edit(s) : s)))
  }

  async updateUrl(id: string, url: string) {
    const clean = cleanUrl(url, this.host)
    this.change(id, (s) => ({ ...s, url: clean }))
  }

  async setActive(id: string, active: boolean) {
    this.change(id, (s) => ({ ...s, active }))
  }

  async remove(id: string) {
    this.save(this.load().filter((s) => s.id !== id))
  }

  async resolve(code: string) {
    const wanted = normaliseAlias(code)
    const all = this.load()
    const found = all.find((s) => s.code === wanted)
    if (!found || !found.active) return null
    const today = new Date(this.now()).toISOString().slice(0, 10)
    // Only the last week is shown, so older days are dropped and storage stays small.
    const cutoff = new Date(this.now() - 29 * 86_400_000).toISOString().slice(0, 10)
    const days = Object.fromEntries(Object.entries(found.days).filter(([d]) => d >= cutoff))
    days[today] = (days[today] ?? 0) + 1
    this.save(all.map((s) => (s.id === found.id ? { ...s, days } : s)))
    return found.url
  }
}

// ---------- Live mode (Supabase) ----------

export interface LinkRow {
  id: string
  code: string
  url: string
  active: boolean
  created_at: string
  linkly_clicks: { day: string; clicks: number }[]
}

export function fromLinkRow(r: LinkRow, now: Date = new Date()): Link {
  const byDay = new Map(r.linkly_clicks.map((c) => [c.day, Number(c.clicks)]))
  return {
    id: r.id, code: r.code, url: r.url, active: r.active, createdAt: r.created_at,
    clicks: [...byDay.values()].reduce((a, b) => a + b, 0),
    last7: lastSevenDays(now).map((day) => ({ day, clicks: byDay.get(day) ?? 0 })),
  }
}

type Failure = { message: string; code?: string }

function check<T>(result: { data: T; error: Failure | null }): T {
  const { error } = result
  if (error) {
    if (error.code === '54000') throw new LimitError()
    if (error.code === '23505') throw new ValidationError('aliasTaken')
    throw new Error(error.message)
  }
  return result.data
}

/** Live mode: Supabase. The owner signs in anonymously; visitors who follow a link need no sign-in at all. */
export class SupabaseRepository implements Repository {
  readonly mode = 'supabase' as const
  private readonly db: SupabaseClient
  private readonly host: string | undefined
  constructor(db: SupabaseClient, host: string | undefined = selfHost()) {
    this.db = db
    this.host = host
  }

  async start() {
    // Following a link must not create accounts: the owner's panel signs in, the redirect page does not.
    if (/^#\/r\//.test(window.location.hash)) return
    if ((await this.db.auth.getSession()).data.session) return
    check(await this.db.auth.signInAnonymously())
  }

  async links() {
    const rows = check(await this.db.from('linkly_links').select('id, code, url, active, created_at, linkly_clicks(day, clicks)').order('created_at', { ascending: false })) as LinkRow[]
    return rows.map((r) => fromLinkRow(r))
  }

  async create(url: string, alias: string) {
    const clean = cleanUrl(url, this.host)
    let code = normaliseAlias(alias)
    const custom = code !== ''
    if (custom) {
      const problem = validateAlias(code)
      if (problem) throw new ValidationError(problem)
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      if (!custom) code = generateCode()
      const result = await this.db.from('linkly_links').insert({ code, url: clean }).select('id').single()
      if (!result.error) {
        const link = (await this.links()).find((l) => l.id === (result.data as { id: string }).id)
        if (!link) throw new NotFoundError()
        return link
      }
      // A generated code that happens to exist is retried with a new one; a chosen alias is reported.
      if (result.error.code !== '23505' || custom) check({ data: null, error: result.error })
    }
    throw new Error('no free code')
  }

  async updateUrl(id: string, url: string) {
    check(await this.db.from('linkly_links').update({ url: cleanUrl(url, this.host) }).eq('id', id))
  }

  async setActive(id: string, active: boolean) {
    check(await this.db.from('linkly_links').update({ active }).eq('id', id))
  }

  async remove(id: string) {
    check(await this.db.from('linkly_links').delete().eq('id', id))
  }

  async resolve(code: string) {
    const result = check(await this.db.rpc('linkly_resolve', { p_code: normaliseAlias(code) })) as string | null
    return result ?? null
  }
}

export function createRepository(): Repository {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  return url && key
    ? new SupabaseRepository(createClient(url, key, { auth: { persistSession: true, storageKey: 'linkly.auth' } }))
    : new LocalRepository(window.localStorage)
}
