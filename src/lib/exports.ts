import { encodeBase32 } from './base32'
import { createAccount, otpToDraft } from './otp'
import { attempt, mergeResults } from './result'
import { parseValue } from './text'
import type { ImportResult, QrDraft } from './types'

type Fields = Record<string, unknown>

const ENCRYPTED = 'This export is encrypted. Export it again without a password, then add the new file.'
const UNKNOWN = 'No 2FA codes found in this export.'
const NESTED_KEYS = ['content', 'info', 'otp', 'login']
const OTP_LINK = /^(?:otpauth|otpauth-migration|steam):/i
const ALIASES = {
  link: ['uri', 'totp', 'otpauth', 'login_totp', 'otp'],
  issuer: ['issuer', 'issuerext'],
  account: ['account', 'username', 'login_username', 'label'],
  name: ['name', 'title'],
  type: ['type', 'tokentype', 'kind', 'entry_type'],
  algorithm: ['algorithm', 'algo'],
  digits: ['digits'],
  period: ['period', 'timer'],
  counter: ['counter'],
}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Lifts nested objects (Proton "content", Aegis "info", ...) into one flat, lower-case record. */
function flatten(entry: Fields): Fields {
  const nested = NESTED_KEYS.map((key) => entry[key]).filter(isFields)
  const pairs = [entry, ...nested].flatMap((part) => Object.entries(part))
  return Object.fromEntries(pairs.map(([key, value]) => [key.toLowerCase(), value]))
}

function pick(fields: Fields, keys: string[]): string {
  const values = keys.map((key) => fields[key])
  const found = values.find((value) => typeof value === 'number' || (typeof value === 'string' && value !== ''))
  return found === undefined ? '' : String(found)
}

/** FreeOTP stores secrets as arrays of signed bytes. */
function readSecret(value: unknown): string {
  if (Array.isArray(value)) return encodeBase32(Uint8Array.from(value.map(Number)))
  return typeof value === 'string' ? value : ''
}

/** Password managers use "type" for the item type (1, "login"), which says nothing about the code. */
function readType(fields: Fields): string | undefined {
  const type = pick(fields, ALIASES.type)
  return /^\d*$|^login$/i.test(type) ? undefined : type
}

function readNames(fields: Fields): { issuer: string; account: string } {
  const issuer = pick(fields, ALIASES.issuer)
  const account = pick(fields, ALIASES.account)
  const name = pick(fields, ALIASES.name)
  if (issuer) return { issuer, account: account || name }
  return account ? { issuer: name, account } : { issuer: '', account: name }
}

function parseEntry(entry: Fields): QrDraft[] {
  const fields = flatten(entry)
  const link = pick(fields, ALIASES.link)
  if (OTP_LINK.test(link)) return parseValue(link, pick(fields, [...ALIASES.name, ...ALIASES.account]))
  return [otpToDraft(createAccount({
    ...readNames(fields),
    secret: link || readSecret(fields.secret),
    type: readType(fields),
    algorithm: pick(fields, ALIASES.algorithm),
    digits: pick(fields, ALIASES.digits),
    period: pick(fields, ALIASES.period),
    counter: pick(fields, ALIASES.counter),
  }))]
}

function parseAnyEntry(entry: unknown, index: number): ImportResult {
  const position = `Entry ${index + 1}`
  if (typeof entry === 'string') return attempt(position, () => parseValue(entry))
  if (!isFields(entry)) return { drafts: [], problems: [`${position}: the format is not supported`] }
  const { issuer, account } = readNames(flatten(entry))
  return attempt(issuer || account || position, () => parseEntry(entry))
}

function isEncrypted(root: Fields): boolean {
  return root.encrypted === true || typeof root.db === 'string'
    || Boolean(root.servicesEncrypted) || (typeof root.content === 'string' && 'salt' in root)
}

/** Password managers also export logins without 2FA. Those are skipped, not errors. */
function withTwoFactor(entries: unknown[]): unknown[] {
  return entries.filter((entry) => isFields(entry) && pick(flatten(entry), ALIASES.link))
}

function findEntries(root: unknown): unknown[] {
  if (Array.isArray(root)) return root
  if (!isFields(root)) return []
  if (isEncrypted(root)) throw new Error(ENCRYPTED)
  if (Array.isArray(root.items)) return withTwoFactor(root.items)
  const container = isFields(root.db) ? root.db : root
  const lists = [container.entries, container.services, container.tokens, container.accounts]
  const list = lists.find((candidate) => Array.isArray(candidate))
  if (list) return list
  return 'secret' in root || 'uri' in root ? [root] : []
}

export function parseJsonExport(root: unknown): ImportResult {
  const entries = findEntries(root)
  if (!entries.length) throw new Error(UNKNOWN)
  return mergeResults(entries.map(parseAnyEntry))
}

/** Returns null when no column holds 2FA data, so the caller can read it as plain text. */
export function parseCsvExport(rows: string[][]): ImportResult | null {
  const [header = [], ...body] = rows
  const keys = header.map((key) => key.trim().toLowerCase())
  const codeKeys = ['secret', ...ALIASES.link].filter((key) => keys.includes(key))
  if (!codeKeys.length) return null
  const records = body.map((row) => Object.fromEntries(keys.map((key, index) => [key, row[index] ?? ''])))
  return parseJsonExport(records.filter((record) => codeKeys.some((key) => record[key])))
}
