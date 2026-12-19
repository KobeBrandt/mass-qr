export type QrKind =
  | 'otp' | 'link' | 'text' | 'wifi' | 'contact'
  | 'email' | 'phone' | 'sms' | 'location' | 'event'

export type OtpType = 'totp' | 'hotp' | 'steam'
export type OtpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512'

/** One 2FA account, normalised from any supported export format. */
export interface OtpAccount {
  type: OtpType
  issuer: string
  account: string
  secret: string
  algorithm: OtpAlgorithm
  digits: number
  period: number
  counter: number
}

/** Something that becomes exactly one QR code. `payload` is the encoded text. */
export interface QrDraft {
  kind: QrKind
  title: string
  subtitle: string
  payload: string
  warning?: string
  otp?: OtpAccount
}

/** Problems are shown to the user, so they must never contain a secret. */
export interface ImportResult {
  drafts: QrDraft[]
  problems: string[]
}
