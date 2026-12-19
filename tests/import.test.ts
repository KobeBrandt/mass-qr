import { describe, expect, it } from 'vitest'
import { encodeBase32 } from '../src/lib/base32'
import { importText } from '../src/lib/importer'

const SECRET = 'JBSWY3DPEHPK3PXP'
const otpLink = (label: string, issuer: string) =>
  `otpauth://totp/${label}?secret=${SECRET}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`
const importJson = (value: unknown) => importText(JSON.stringify(value))

describe('Proton Authenticator export', () => {
  const entry = (uri: string, name: string, entry_type = 'Totp') =>
    ({ id: '', content: { uri, entry_type, name }, note: null })

  it('reads every entry', () => {
    const result = importJson({ version: 1, entries: [entry(otpLink('me%40example.com', 'Discord'), 'me@example.com')] })
    expect(result.problems).toEqual([])
    expect(result.drafts[0]).toMatchObject({ title: 'Discord', subtitle: 'me@example.com' })
    expect(result.drafts[0]?.payload).toBe(otpLink('Discord:me%40example.com', 'Discord'))
  })

  it('uses the entry name when the link has no label', () => {
    const { drafts } = importJson({ version: 1, entries: [entry(otpLink('', 'Discord'), 'kim')] })
    expect(drafts[0]?.subtitle).toBe('kim')
  })

  it('reads Steam entries with a warning', () => {
    const { drafts } = importJson({ version: 1, entries: [entry(`steam://${SECRET}`, 'gamer', 'Steam')] })
    expect(drafts[0]).toMatchObject({ payload: `steam://${SECRET}`, subtitle: 'gamer' })
    expect(drafts[0]?.warning).toBeTruthy()
  })

  it('keeps good entries and names the broken one', () => {
    const broken = entry('otpauth://totp/x?secret=&issuer=Broken', 'Broken')
    const result = importJson({ version: 1, entries: [entry(otpLink('a', 'Good'), 'a'), broken] })
    expect(result.drafts).toHaveLength(1)
    expect(result.problems).toEqual(['Broken: the secret is missing'])
  })
})

describe('other exports', () => {
  const expected = { issuer: 'GitHub', account: 'kim', secret: SECRET, digits: 8, period: 60, algorithm: 'SHA256', type: 'totp' }
  const bytes = [72, 101, 108, 108, 111, 33, -34, -83, -66, -17]
  const otp = { digits: 8, period: 60, algorithm: 'SHA256' }
  const cases: [string, unknown][] = [
    ['Aegis', { version: 1, db: { version: 2, entries: [{ type: 'totp', name: 'kim', issuer: 'GitHub', info: { secret: SECRET, algo: 'SHA256', digits: 8, period: 60 } }] } }],
    ['2FAS', { services: [{ name: 'GitHub', secret: SECRET, otp: { ...otp, account: 'kim', tokenType: 'TOTP' } }] }],
    ['andOTP', [{ ...otp, secret: SECRET, issuer: 'GitHub', label: 'kim', type: 'TOTP' }]],
    ['Raivo', [{ issuer: 'GitHub', account: 'kim', secret: SECRET, algorithm: 'SHA256', digits: '8', kind: 'TOTP', timer: '60', counter: '0' }]],
    ['FreeOTP+', { tokens: [{ algo: 'SHA256', digits: 8, period: 60, issuerExt: 'GitHub', label: 'kim', secret: bytes, type: 'TOTP' }] }],
  ]

  it.each(cases)('reads %s', (_name, data) => {
    const result = importJson(data)
    expect(result.problems).toEqual([])
    expect(result.drafts[0]?.otp).toMatchObject(expected)
  })

  it('reads Bitwarden and skips logins without 2FA', () => {
    const items = [
      { type: 1, name: 'GitHub', login: { username: 'kim', totp: 'jbsw y3dp ehpk 3pxp' } },
      { type: 1, name: 'No code', login: { username: 'kim', totp: null } },
    ]
    const result = importJson({ encrypted: false, items })
    expect(result.problems).toEqual([])
    expect(result.drafts).toHaveLength(1)
    expect(result.drafts[0]?.otp).toMatchObject({ issuer: 'GitHub', account: 'kim', secret: SECRET })
  })

  it('reads CSV with quoted cells', () => {
    const csv = `type,name,notes,login_username,login_totp\r\nlogin,"Shop, Inc","a ""b""\nc",kim,${SECRET}\r\nlogin,Empty,,kim,\r\n`
    const result = importText(csv)
    expect(result.problems).toEqual([])
    expect(result.drafts.map((draft) => draft.title)).toEqual(['Shop, Inc'])
  })

  it.each([
    [{ encrypted: true, data: 'x' }], [{ db: 'x' }], [{ servicesEncrypted: 'x' }], [{ version: 1, salt: 'x', content: 'x' }],
  ])('explains that an export is encrypted', (data) => {
    expect(() => importJson(data)).toThrow('encrypted')
  })

  it('rejects damaged, unknown and malformed JSON', () => {
    expect(() => importText('{"version":1,')).toThrow('damaged')
    expect(() => importJson({ hello: 1 })).toThrow('No 2FA codes')
    expect(() => importText('name,secret\n')).toThrow('No 2FA codes')
    expect(importJson([{ secret: SECRET }, [1]]).problems).toEqual(['Entry 2: the format is not supported'])
  })
})

describe('Google Authenticator export', () => {
  const text = (value: string) => [...new TextEncoder().encode(value)]
  const block = (id: number, bytes: number[]) => [id * 8 + 2, bytes.length, ...bytes]
  const toUri = (bytes: number[]) =>
    `otpauth-migration://offline?data=${encodeURIComponent(btoa(String.fromCharCode(...bytes)))}`
  const secret = [250, 251, 252, 253, 254]
  const first = [...block(1, secret), ...block(2, text('GitHub:kim')), ...block(3, text('GitHub')), 32, 1, 40, 1, 48, 2]
  const second = [...block(1, secret), ...block(2, text('counter')), 32, 2, 40, 2, 48, 1, 56, 0xac, 0x02]

  it('splits the bundle into accounts', () => {
    const { drafts, problems } = importText(toUri([...block(1, first), ...block(1, second), 16, 1]))
    expect(problems).toEqual([])
    expect(drafts[0]?.otp).toMatchObject({ issuer: 'GitHub', account: 'kim', type: 'totp', digits: 6, secret: encodeBase32(Uint8Array.from(secret)) })
    expect(drafts[1]?.otp).toMatchObject({ account: 'counter', type: 'hotp', digits: 8, algorithm: 'SHA256', counter: 300 })
  })

  it.each([
    'otpauth-migration://offline', 'otpauth-migration://offline?data=%%%',
    toUri(block(1, first).slice(0, 10)), toUri([16, 1]), toUri([13]), toUri([8, 0x80]),
  ])('reports a damaged bundle', (uri) => {
    expect(importText(uri).problems[0]).toContain('damaged')
  })
})

describe('links and text', () => {
  it('makes one code per line and skips blank lines', () => {
    const { drafts } = importText('https://www.example.com/a\n\nexample.org/x\nhello, world\nWIFI:T:WPA;S:x;;')
    expect(drafts.map(({ kind, title }) => [kind, title])).toEqual([
      ['link', 'example.com'], ['link', 'example.org'], ['text', 'hello, world'], ['wifi', 'Wi-Fi network'],
    ])
    expect(drafts[1]?.payload).toBe('https://example.org/x')
  })

  it('keeps text together when asked, and contact cards always', () => {
    expect(importText('{a\nb', false).drafts.map((draft) => draft.payload)).toEqual(['{a\nb'])
    expect(importText('BEGIN:VCARD\nFN:Kim\nEND:VCARD').drafts).toHaveLength(1)
  })

  it('gives nothing for empty input', () => {
    expect(importText('  \n ')).toEqual({ drafts: [], problems: [] })
  })

  it.each([
    ['otpauth:nope', 'not a valid'],
    [`otpauth://yubi/a?secret=${SECRET}`, 'not supported'],
    ['otpauth://totp/a?secret=A1!', 'not allowed'],
    [`otpauth://totp/a?secret=${SECRET}&digits=99`, 'digits'],
    [`otpauth://totp/a?secret=${SECRET}&period=0`, 'period'],
    [`otpauth://totp/a?secret=${SECRET}&algorithm=MD5`, 'MD5'],
  ])('explains why %s fails', (link, reason) => {
    const { drafts, problems } = importText(link)
    expect(drafts).toEqual([])
    expect(problems[0]).toContain(reason)
  })

  it('accepts a label with broken percent encoding', () => {
    expect(importText(`otpauth://totp/100%?secret=${SECRET}`).drafts[0]?.title).toBe('100%')
  })
})
