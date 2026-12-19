import { normalizeSecret } from './base32'
import type { OtpAccount, OtpAlgorithm, OtpType, QrDraft } from './types'

const DEFAULT_DIGITS = 6
const DEFAULT_PERIOD = 30
const MIN_DIGITS = 4
const MAX_DIGITS = 10
const STEAM_WARNING = 'Steam Guard code. Only some apps can scan this.'

/** Loosely typed account fields, as found in URIs and export files. */
export interface RawOtp {
  type?: string
  issuer?: string
  account?: string
  secret?: string
  algorithm?: string
  digits?: string | number
  period?: string | number
  counter?: string | number
}

interface IntegerRule {
  name: string
  fallback: number
  min: number
  max?: number
}

function parseType(value = 'totp'): OtpType {
  const type = value.toLowerCase()
  if (type === 'totp' || type === 'hotp' || type === 'steam') return type
  throw new Error(`"${value}" codes are not supported`)
}

function parseAlgorithm(value: string | undefined): OtpAlgorithm {
  const algorithm = (value || 'SHA1').toUpperCase().replace(/^HMAC/, '').replace('-', '')
  if (algorithm === 'SHA1' || algorithm === 'SHA256' || algorithm === 'SHA512') return algorithm
  throw new Error(`the algorithm "${value}" is not supported`)
}

function parseInteger(value: string | number | undefined, rule: IntegerRule): number {
  if (value === undefined || value === '') return rule.fallback
  const parsed = Number(value)
  const max = rule.max ?? Number.MAX_SAFE_INTEGER
  if (!Number.isInteger(parsed) || parsed < rule.min || parsed > max) {
    throw new Error(`the ${rule.name} value is not valid`)
  }
  return parsed
}

/** Validates raw fields and fills in the otpauth defaults. Throws on invalid data. */
export function createAccount(raw: RawOtp): OtpAccount {
  return {
    type: parseType(raw.type),
    issuer: raw.issuer?.trim() ?? '',
    account: raw.account?.trim() ?? '',
    secret: normalizeSecret(raw.secret ?? ''),
    algorithm: parseAlgorithm(raw.algorithm),
    digits: parseInteger(raw.digits, { name: 'digits', fallback: DEFAULT_DIGITS, min: MIN_DIGITS, max: MAX_DIGITS }),
    period: parseInteger(raw.period, { name: 'period', fallback: DEFAULT_PERIOD, min: 1 }),
    counter: parseInteger(raw.counter, { name: 'counter', fallback: 0, min: 0 }),
  }
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

function splitLabel(label: string): { issuer: string; account: string } {
  const separator = label.indexOf(':')
  if (separator < 0) return { issuer: '', account: label }
  return { issuer: label.slice(0, separator), account: label.slice(separator + 1) }
}

/** Parses an otpauth:// link. `fallbackName` is used when the link has no label. */
export function parseOtpUri(uri: string, fallbackName = ''): OtpAccount {
  const match = /^otpauth:\/\/([^/?]+)\/?([^?]*)\??(.*)$/is.exec(uri.trim())
  if (!match) throw new Error('this is not a valid otpauth link')
  const [, type, label = '', query = ''] = match
  const params = new URLSearchParams(query.replace(/#.*$/, ''))
  const read = (key: string) => params.get(key) ?? undefined
  const names = splitLabel(safeDecode(label))
  return createAccount({
    type,
    issuer: read('issuer') || names.issuer,
    account: names.account || fallbackName,
    secret: read('secret'),
    algorithm: read('algorithm'),
    digits: read('digits'),
    period: read('period'),
    counter: read('counter'),
  })
}

export function buildOtpUri(otp: OtpAccount): string {
  if (otp.type === 'steam') return `steam://${otp.secret}`
  const label = [otp.issuer, otp.account].filter(Boolean).map(encodeURIComponent).join(':')
  const issuer = otp.issuer ? `&issuer=${encodeURIComponent(otp.issuer)}` : ''
  const moving = otp.type === 'hotp' ? `counter=${otp.counter}` : `period=${otp.period}`
  return `otpauth://${otp.type}/${label}?secret=${otp.secret}${issuer}&algorithm=${otp.algorithm}&digits=${otp.digits}&${moving}`
}

export function otpToDraft(otp: OtpAccount): QrDraft {
  return {
    kind: 'otp',
    title: otp.issuer || otp.account || 'Unnamed account',
    subtitle: otp.issuer ? otp.account : '',
    payload: buildOtpUri(otp),
    warning: otp.type === 'steam' ? STEAM_WARNING : undefined,
    otp,
  }
}
