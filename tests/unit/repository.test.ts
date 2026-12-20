import { beforeEach, describe, expect, it } from 'vitest'
import { fromLinkRow, LimitError, LocalRepository, NotFoundError, ValidationError } from '../../src/lib/repository.ts'

let clock: number
let n: number
let codes: string[]
const repo = () => new LocalRepository(localStorage, { now: () => clock, newId: () => `id${++n}`, code: () => codes.shift() ?? `code${++n}`, host: 'nastiano.github.io' })

beforeEach(() => {
  clock = Date.parse('2026-12-20T12:00:00Z')
  n = 0
  codes = []
})

describe('LocalRepository', () => {
  it('starts empty: no invented links', async () => {
    expect(await repo().links()).toEqual([])
  })

  it('creates a link with a generated code, and keeps it', async () => {
    codes = ['abc234']
    const link = await repo().create('https://example.com/page', '')
    expect(link).toMatchObject({ code: 'abc234', url: 'https://example.com/page', active: true, clicks: 0 })
    expect(link.last7).toHaveLength(7)
    expect(await repo().links()).toEqual([link])
  })

  it('creates a link with a chosen alias, lower-cased', async () => {
    expect((await repo().create('https://example.com', ' My-Link ')).code).toBe('my-link')
  })

  it('retries a generated code that already exists, but reports a taken alias', async () => {
    const r = repo()
    codes = ['same22', 'same22', 'other3']
    await r.create('https://example.com/1', '')
    expect((await r.create('https://example.com/2', '')).code).toBe('other3')
    await r.create('https://example.com/3', 'taken')
    await expect(r.create('https://example.com/4', 'TAKEN')).rejects.toMatchObject({ code: 'aliasTaken' })
  })

  it('refuses bad addresses and aliases and stores nothing', async () => {
    const r = repo()
    await expect(r.create('javascript:alert(1)', '')).rejects.toMatchObject({ code: 'urlScheme' })
    await expect(r.create('https://nastiano.github.io/x', '')).rejects.toMatchObject({ code: 'urlSelf' })
    await expect(r.create('https://example.com', 'admin')).rejects.toMatchObject({ code: 'aliasReserved' })
    await expect(r.create('https://example.com', 'a b')).rejects.toBeInstanceOf(ValidationError)
    expect(await r.links()).toEqual([])
  })

  it('limits links to 20', async () => {
    const r = repo()
    for (let i = 0; i < 20; i++) await r.create(`https://example.com/${i}`, '')
    await expect(r.create('https://example.com/21', '')).rejects.toBeInstanceOf(LimitError)
  })

  it('counts a click per visit, per day, and only for active links', async () => {
    const r = repo()
    const link = await r.create('https://example.com/x', 'gogo')
    expect(await r.resolve('GOGO')).toBe('https://example.com/x')
    expect(await r.resolve('gogo')).toBe('https://example.com/x')
    clock += 86_400_000
    expect(await r.resolve('gogo')).toBe('https://example.com/x')
    const [now] = await r.links()
    expect(now.clicks).toBe(3)
    expect(now.last7.map((d) => d.clicks)).toEqual([0, 0, 0, 0, 0, 2, 1])
    await r.setActive(link.id, false)
    expect(await r.resolve('gogo')).toBeNull()
    expect((await r.links())[0].clicks).toBe(3)
    await r.setActive(link.id, true)
    expect(await r.resolve('gogo')).not.toBeNull()
  })

  it('answers null for codes that do not exist, without counting anything', async () => {
    const r = repo()
    await r.create('https://example.com/x', 'gogo')
    expect(await r.resolve('nope')).toBeNull()
    expect(await r.resolve('')).toBeNull()
    expect((await r.links())[0].clicks).toBe(0)
  })

  it('changes the destination (validated), and removes a link', async () => {
    const r = repo()
    const link = await r.create('https://example.com/old', 'gogo')
    await r.updateUrl(link.id, 'https://example.com/new')
    expect(await r.resolve('gogo')).toBe('https://example.com/new')
    await expect(r.updateUrl(link.id, 'data:text/html,x')).rejects.toMatchObject({ code: 'urlScheme' })
    await expect(r.updateUrl('missing', 'https://example.com')).rejects.toBeInstanceOf(NotFoundError)
    await r.remove(link.id)
    expect(await r.resolve('gogo')).toBeNull()
    expect(await r.links()).toEqual([])
  })

  it('lists the newest first', async () => {
    const r = repo()
    await r.create('https://example.com/1', 'first')
    clock += 1000
    await r.create('https://example.com/2', 'second')
    expect((await r.links()).map((l) => l.code)).toEqual(['second', 'first'])
  })

  it('drops corrupt or unsafe stored entries instead of trusting them', async () => {
    const r = repo()
    await r.create('https://example.com/ok', 'good')
    const data = JSON.parse(localStorage.getItem('linkly.data.v1')!)
    data.push(
      { id: 'a', code: 'evil', url: 'javascript:alert(1)', active: true },
      { id: 'b', code: 'admin', url: 'https://example.com' },
      { id: 'c', code: 'x', url: 'https://example.com' },
      { code: 'noid', url: 'https://example.com' }, 42, null, 'junk',
    )
    localStorage.setItem('linkly.data.v1', JSON.stringify(data))
    expect((await repo().links()).map((l) => l.code)).toEqual(['good'])
    expect(await repo().resolve('evil')).toBeNull()
    localStorage.setItem('linkly.data.v1', '{broken')
    expect(await repo().links()).toEqual([])
  })
})

describe('Supabase row mapping', () => {
  it('sums the clicks and fills the last 7 days', () => {
    const link = fromLinkRow(
      { id: 'i', code: 'gogo', url: 'https://example.com/', active: true, created_at: '2026-12-01T00:00:00Z', linkly_clicks: [{ day: '2026-12-20', clicks: 4 }, { day: '2026-12-18', clicks: 2 }, { day: '2026-11-01', clicks: 9 }] },
      new Date('2026-12-20T12:00:00Z'),
    )
    expect(link.clicks).toBe(15)
    expect(link.last7.map((d) => d.clicks)).toEqual([0, 0, 0, 0, 2, 0, 4])
    expect(link.last7[6].day).toBe('2026-12-20')
  })
})
