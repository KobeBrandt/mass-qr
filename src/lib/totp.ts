import { decodeBase32 } from './base32'
import type { OtpAccount, OtpAlgorithm } from './types'

const MS_PER_SECOND = 1000
const COUNTER_BYTES = 8
const OFFSET_MASK = 0x0f
const POSITIVE_INT_MASK = 0x7fffffff
const HASH_NAMES: Record<OtpAlgorithm, string> = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }

export function timeStep(otp: OtpAccount, now: number): number {
  return Math.floor(now / MS_PER_SECOND / otp.period)
}

/** Calculates the code for one time step (RFC 6238). */
export async function generateCode(otp: OtpAccount, step: number): Promise<string> {
  const algorithm = { name: 'HMAC', hash: HASH_NAMES[otp.algorithm] }
  const key = await crypto.subtle.importKey('raw', decodeBase32(otp.secret), algorithm, false, ['sign'])
  const message = new DataView(new ArrayBuffer(COUNTER_BYTES))
  message.setBigUint64(0, BigInt(step))
  const digest = new DataView(await crypto.subtle.sign('HMAC', key, message))
  const offset = digest.getUint8(digest.byteLength - 1) & OFFSET_MASK
  const value = digest.getUint32(offset) & POSITIVE_INT_MASK
  return String(value % 10 ** otp.digits).padStart(otp.digits, '0')
}
