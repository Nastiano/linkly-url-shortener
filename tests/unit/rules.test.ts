import { describe, expect, it } from 'vitest'
import { checkUrl, generateCode, lastSevenDays, normaliseAlias, validateAlias } from '../../src/lib/rules.ts'

describe('checkUrl', () => {
  it('accepts http and https addresses and returns them normalised', () => {
    expect(checkUrl('https://example.com')).toEqual({ error: null, url: 'https://example.com/' })
    expect(checkUrl('  http://Example.com/a?b=1#c ')).toEqual({ error: null, url: 'http://example.com/a?b=1#c' })
    expect(checkUrl('https://example.com:8443/x')).toEqual({ error: null, url: 'https://example.com:8443/x' })
    expect(checkUrl('https://bücher.example/ü')).toEqual({ error: null, url: 'https://xn--bcher-kva.example/%C3%BC' })
  })

  it('refuses everything that is not a plain web address', () => {
    const cases: [string, string][] = [
      ['', 'urlEmpty'], ['   ', 'urlEmpty'],
      ['javascript:alert(1)', 'urlScheme'], ['JavaScript:alert(1)', 'urlScheme'], ['data:text/html,<script>1</script>', 'urlScheme'],
      ['file:///etc/passwd', 'urlScheme'], ['ftp://example.com', 'urlScheme'], ['mailto:a@b.co', 'urlScheme'], ['vbscript:x', 'urlScheme'],
      ['example.com', 'urlInvalid'], ['www.example.com/a', 'urlInvalid'], ['//example.com', 'urlInvalid'], ['not a url', 'urlInvalid'],
      ['https://exa mple.com', 'urlInvalid'], ['https://example.com/a\nb', 'urlInvalid'], ['https://', 'urlInvalid'],
      ['https://user:pass@example.com', 'urlCredentials'], ['https://user@example.com', 'urlCredentials'],
      ['https://example.com/' + 'a'.repeat(2100), 'urlTooLong'],
    ]
    for (const [input, error] of cases) expect(checkUrl(input).error, input).toBe(error)
  })

  it('refuses links back to the host that serves the app, in any letter case', () => {
    expect(checkUrl('https://nastiano.github.io/linkly/', 'nastiano.github.io').error).toBe('urlSelf')
    expect(checkUrl('https://NASTIANO.github.io/', 'nastiano.github.io').error).toBe('urlSelf')
    expect(checkUrl('https://other.github.io/', 'nastiano.github.io').error).toBeNull()
  })
})

describe('validateAlias', () => {
  it('accepts 3 to 32 letters, digits, dashes and underscores', () => {
    for (const ok of ['abc', 'my-link', 'my_link', 'A1b2', 'a'.repeat(32), '2026-sale']) expect(validateAlias(ok), ok).toBeNull()
  })
  it('refuses the rest, with the reason', () => {
    expect(validateAlias('ab')).toBe('aliasLength')
    expect(validateAlias('a'.repeat(33))).toBe('aliasLength')
    expect(validateAlias('')).toBe('aliasLength')
    for (const bad of ['has space', 'a/b', 'a.b', 'ñandú', '-start', '_start', 'a#b', 'a?b', '<b>']) expect(validateAlias(bad), bad).toBe('aliasInvalid')
    for (const reserved of ['admin', 'ADMIN', 'api', 'new']) expect(validateAlias(reserved), reserved).toBe('aliasReserved')
  })
  it('is case-insensitive', () => expect(normaliseAlias('  MyLink ')).toBe('mylink'))
})

describe('generateCode', () => {
  it('makes 6 characters from the unambiguous alphabet', () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{6}$/)
  })
  it('never uses a byte that would bias the alphabet', () => {
    // 255 and 250 are above the last full multiple of 31 (248): they are skipped, not mapped.
    let calls = 0
    const code = generateCode((bytes) => {
      calls++
      bytes.set(calls === 1 ? [255, 250, 249, 248, 0, 1] : [2, 3, 4, 5, 6, 7])
    })
    expect(code).toHaveLength(6)
    expect(calls).toBe(2)
    expect(code).toBe('abcdef') // 255, 250, 249 and 248 were skipped; 0 and 1 became a and b
  })
  it('does not repeat in practice', () => {
    const seen = new Set(Array.from({ length: 5000 }, () => generateCode()))
    expect(seen.size).toBe(5000)
  })
})

describe('lastSevenDays', () => {
  it('ends today and crosses months and years', () => {
    expect(lastSevenDays(new Date('2027-01-03T10:00:00Z'))).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
})
