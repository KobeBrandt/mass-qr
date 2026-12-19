import { parseMigrationUri } from './migration'
import { createAccount, otpToDraft, parseOtpUri } from './otp'
import { attempt, mergeResults } from './result'
import type { ImportResult, QrDraft, QrKind } from './types'

const BARE_DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:[/?#:]\S*)?$/i
const MULTILINE_BLOCK = /^BEGIN:(?:VCARD|VEVENT|VCALENDAR)/i
const PREFIXES: [pattern: RegExp, kind: QrKind, title: string][] = [
  [/^wifi:/i, 'wifi', 'Wi-Fi network'],
  [/^mailto:/i, 'email', 'Email'],
  [/^tel:/i, 'phone', 'Phone number'],
  [/^sms(?:to)?:/i, 'sms', 'Text message'],
  [/^geo:/i, 'location', 'Location'],
  [/^BEGIN:VCARD/i, 'contact', 'Contact'],
  [/^BEGIN:V(?:EVENT|CALENDAR)/i, 'event', 'Event'],
]

function linkDraft(url: string): QrDraft {
  const host = URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : ''
  return { kind: 'link', title: host || url, subtitle: url, payload: url }
}

function plainDraft(text: string): QrDraft {
  if (/^https?:\/\/\S+$/i.test(text)) return linkDraft(text)
  if (BARE_DOMAIN.test(text)) return linkDraft(`https://${text}`)
  const [, kind, title] = PREFIXES.find(([pattern]) => pattern.test(text)) ?? []
  return { kind: kind ?? 'text', title: title ?? text, subtitle: '', payload: text }
}

/** Turns one value into QR codes. A Google Authenticator export can give several. */
export function parseValue(text: string, fallbackName = ''): QrDraft[] {
  if (/^otpauth-migration:/i.test(text)) return parseMigrationUri(text).map(otpToDraft)
  if (/^otpauth:/i.test(text)) return [otpToDraft(parseOtpUri(text, fallbackName))]
  const secret = /^steam:\/\/([a-z2-7]+=*)$/i.exec(text)?.[1]
  if (!secret) return [plainDraft(text)]
  return [otpToDraft(createAccount({ type: 'steam', issuer: 'Steam', account: fallbackName, secret }))]
}

export function parseText(text: string, onePerLine = true): ImportResult {
  const trimmed = text.trim()
  const isSingle = !onePerLine || MULTILINE_BLOCK.test(trimmed)
  const values = isSingle ? [trimmed] : trimmed.split(/\r?\n/).map((line) => line.trim())
  return mergeResults(values.map((value, index) =>
    attempt(`Line ${index + 1}`, () => (value ? parseValue(value) : []))))
}
