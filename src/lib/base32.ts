const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BITS_PER_CHAR = 5
const BITS_PER_BYTE = 8
const BYTE_MASK = 0xff
const CHAR_MASK = 0x1f

/** Strips spaces, dashes and padding. Throws when the secret is empty or not base32. */
export function normalizeSecret(secret: string): string {
  const cleaned = secret.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  if (!cleaned) throw new Error('the secret is missing')
  if (!/^[A-Z2-7]+$/.test(cleaned)) throw new Error('the secret has characters that are not allowed')
  return cleaned
}

export function encodeBase32(bytes: Uint8Array): string {
  let output = ''
  let buffer = 0
  let bits = 0
  for (const byte of bytes) {
    buffer = (buffer << BITS_PER_BYTE) | byte
    bits += BITS_PER_BYTE
    while (bits >= BITS_PER_CHAR) {
      bits -= BITS_PER_CHAR
      output += ALPHABET.charAt((buffer >>> bits) & CHAR_MASK)
    }
    buffer &= (1 << bits) - 1
  }
  return bits ? output + ALPHABET.charAt((buffer << (BITS_PER_CHAR - bits)) & CHAR_MASK) : output
}

export function decodeBase32(secret: string): Uint8Array<ArrayBuffer> {
  const bytes: number[] = []
  let buffer = 0
  let bits = 0
  for (const char of normalizeSecret(secret)) {
    buffer = (buffer << BITS_PER_CHAR) | ALPHABET.indexOf(char)
    bits += BITS_PER_CHAR
    if (bits >= BITS_PER_BYTE) {
      bits -= BITS_PER_BYTE
      bytes.push((buffer >>> bits) & BYTE_MASK)
    }
    buffer &= (1 << bits) - 1
  }
  return new Uint8Array(bytes)
}
