import { encodeBase32 } from './base32'
import { createAccount, type RawOtp } from './otp'
import type { OtpAccount } from './types'

const DAMAGED = 'the Google Authenticator export is damaged or incomplete'
const WIRE_VARINT = 0
const WIRE_BYTES = 2
const WIRE_TYPE_COUNT = 8
const VARINT_BASE = 128
const ACCOUNT_FIELD = 1

/** Positions match the enum values in Google's export format. */
const ALGORITHMS = ['SHA1', 'SHA1', 'SHA256', 'SHA512', 'MD5']
const DIGITS = [6, 6, 8]
const TYPES = ['totp', 'hotp', 'totp']

interface ProtoField {
  id: number
  value: number
  bytes: Uint8Array
}

const FIELD_READERS: Record<number, (field: ProtoField) => RawOtp> = {
  1: ({ bytes }) => ({ secret: encodeBase32(bytes) }),
  2: ({ bytes }) => ({ account: new TextDecoder().decode(bytes) }),
  3: ({ bytes }) => ({ issuer: new TextDecoder().decode(bytes) }),
  4: ({ value }) => ({ algorithm: ALGORITHMS[value] }),
  5: ({ value }) => ({ digits: DIGITS[value] }),
  6: ({ value }) => ({ type: TYPES[value] }),
  7: ({ value }) => ({ counter: value }),
}

class ProtoReader {
  private position = 0
  private readonly data: Uint8Array

  constructor(data: Uint8Array) {
    this.data = data
  }

  readFields(): ProtoField[] {
    const fields: ProtoField[] = []
    while (this.position < this.data.length) fields.push(this.readField())
    return fields
  }

  private readField(): ProtoField {
    const tag = this.readVarint()
    const id = Math.floor(tag / WIRE_TYPE_COUNT)
    const wireType = tag % WIRE_TYPE_COUNT
    if (wireType === WIRE_VARINT) return { id, value: this.readVarint(), bytes: new Uint8Array() }
    if (wireType === WIRE_BYTES) return { id, value: 0, bytes: this.readBytes(this.readVarint()) }
    throw new Error(DAMAGED)
  }

  private readVarint(): number {
    let value = 0
    let factor = 1
    for (;;) {
      const byte = this.data[this.position++]
      if (byte === undefined) throw new Error(DAMAGED)
      value += (byte % VARINT_BASE) * factor
      if (byte < VARINT_BASE) return value
      factor *= VARINT_BASE
    }
  }

  private readBytes(length: number): Uint8Array {
    const end = this.position + length
    if (end > this.data.length) throw new Error(DAMAGED)
    const bytes = this.data.slice(this.position, end)
    this.position = end
    return bytes
  }
}

function decodeData(uri: string): Uint8Array {
  const raw = /[?&]data=([^&#]+)/i.exec(uri)?.[1]
  if (!raw) throw new Error(DAMAGED)
  try {
    const base64 = decodeURIComponent(raw).replace(/[ -]/g, '+').replace(/_/g, '/')
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  } catch {
    throw new Error(DAMAGED)
  }
}

function readAccount(bytes: Uint8Array): OtpAccount {
  const parts = new ProtoReader(bytes).readFields().map((field) => FIELD_READERS[field.id]?.(field) ?? {})
  const raw: RawOtp = Object.assign({}, ...parts)
  const prefix = `${raw.issuer}:`
  const account = raw.account?.startsWith(prefix) ? raw.account.slice(prefix.length) : raw.account
  return createAccount({ ...raw, account })
}

/** Decodes an otpauth-migration:// link from Google Authenticator into its accounts. */
export function parseMigrationUri(uri: string): OtpAccount[] {
  const fields = new ProtoReader(decodeData(uri)).readFields()
  const accounts = fields.filter((field) => field.id === ACCOUNT_FIELD).map((field) => readAccount(field.bytes))
  if (!accounts.length) throw new Error(DAMAGED)
  return accounts
}
