import { describe, expect, it } from 'vitest'
import { encodeBase32 } from '../src/lib/base32'
import { fileName } from '../src/lib/download'
import { FORMS } from '../src/lib/forms'
import { createAccount, parseOtpUri } from '../src/lib/otp'
import { createMatrix, matrixToPixels, matrixToSvg, readQrCode } from '../src/lib/qr'
import { generateCode, timeStep } from '../src/lib/totp'
import { useQrItems } from '../src/composables/useQrItems'

const SECRET = 'JBSWY3DPEHPK3PXP'
const scan = (payload: string) => readQrCode(matrixToPixels(createMatrix(payload)))

function build(kind: string, values: Record<string, string>) {
  const form = FORMS.find((candidate) => candidate.kind === kind)
  if (!form) throw new Error(`No form for ${kind}`)
  const initial = Object.fromEntries(form.fields.map((field) => [field.key, field.initial ?? '']))
  return form.build({ ...initial, ...values })
}

describe('QR codes', () => {
  it('scans back to the same account', () => {
    const draft = build('otp', { issuer: 'Café & Co', account: 'a+b@example.com', secret: SECRET })
    const scanned = scan(draft.payload) ?? ''
    expect(scanned).toBe(draft.payload)
    expect(parseOtpUri(scanned)).toEqual(draft.otp)
  })

  it('returns nothing for an image without codes', () => {
    expect(readQrCode({ data: new Uint8ClampedArray(160_000).fill(255), width: 200, height: 200 })).toBeNull()
  })

  it('keeps accents and emoji', () => {
    expect(scan('Zoë 🎉')).toBe('Zoë 🎉')
  })

  it('creates an SVG and refuses text that is too long', () => {
    expect(matrixToSvg(createMatrix('hi'))).toMatch(/^<svg .*<\/svg>$/)
    expect(() => createMatrix('é'.repeat(3000))).toThrow('too long')
  })
})

describe('live codes', () => {
  const ascii = (text: string) => encodeBase32(new TextEncoder().encode(text))
  const key = '1234567890'.repeat(7)

  // Test vectors from RFC 6238, appendix B.
  it.each([
    ['SHA1', 20, 59, '94287082'],
    ['SHA256', 32, 1111111109, '68084774'],
    ['SHA512', 64, 20000000000, '47863826'],
  ])('matches the standard for %s', async (algorithm, length, seconds, expected) => {
    const otp = createAccount({ algorithm, digits: 8, secret: ascii(key.slice(0, length)) })
    expect(await generateCode(otp, timeStep(otp, seconds * 1000))).toBe(expected)
  })
})

describe('forms', () => {
  it('escapes Wi-Fi details', () => {
    expect(build('wifi', { name: 'a;b', password: 'p:"q\\' }).payload).toBe('WIFI:T:WPA;S:a\\;b;P:p\\:\\"q\\\\;;')
    expect(build('wifi', { name: 'x', security: 'nopass', hidden: 'yes' }).payload).toBe('WIFI:T:nopass;S:x;H:true;;')
  })

  it('builds contacts and events', () => {
    expect(build('contact', { first: 'Kim', last: 'Doe', website: 'https://example.com' }).payload)
      .toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:Doe;Kim;;;\r\nFN:Kim Doe\r\nURL:https://example.com\r\nEND:VCARD')
    expect(build('event', { name: 'Party', start: '2027-01-02T20:00', end: '2027-01-02T23:00' }).payload)
      .toContain('DTSTART:20270102T200000\r\nDTEND:20270102T230000')
    expect(() => build('event', { name: 'x', start: '2027-01-02T20:00', end: '2027-01-01T20:00' })).toThrow('ends before')
  })

  it('builds email, phone, text message and location', () => {
    expect(build('email', { to: 'a@example.com', subject: 'Hi & bye' }).payload).toBe('mailto:a@example.com?subject=Hi%20%26%20bye')
    expect(build('phone', { phone: '+32 (0)1 23' }).payload).toBe('tel:+320123')
    expect(build('sms', { phone: '12 34', message: 'yo' }).payload).toBe('SMSTO:1234:yo')
    expect(build('location', { latitude: '50.8', longitude: '4.3' }).payload).toBe('geo:50.8,4.3')
  })
})

describe('list of codes', () => {
  const draft = (payload: string) => ({ kind: 'text' as const, title: payload, subtitle: '', payload })

  it('skips duplicates and reports codes that do not fit', () => {
    const list = useQrItems()
    list.addResult({ drafts: [draft('a'), draft('a'), draft('x'.repeat(5000))], problems: ['Line 9: broken'] })
    expect(list.items.value).toHaveLength(1)
    expect(list.message.value).toBe('Added 1 QR code. Skipped 1 you already have.')
    expect(list.problems.value).toHaveLength(2)
  })

  it('removes, clears and reports errors', () => {
    const list = useQrItems()
    list.addResult({ drafts: [draft('a'), draft('b')], problems: [] })
    const id = list.items.value[0]?.id ?? 0
    list.scannedIds.value.add(id)
    list.remove(id)
    expect(list.scannedCount.value).toBe(0)
    expect(list.items.value).toHaveLength(1)
    list.reportError(new Error('Nope'))
    expect(list.problems.value).toEqual(['Nope'])
    list.clear()
    expect(list.items.value).toEqual([])
    expect(list.problems.value).toEqual([])
  })

  it('makes safe file names', () => {
    expect(fileName({ kind: 'otp', title: 'A/B:C', subtitle: 'k@x.be', payload: '' })).toBe('A-B-C k@x.be')
    expect(fileName(draft('///'))).toBe('qr-code')
  })
})
