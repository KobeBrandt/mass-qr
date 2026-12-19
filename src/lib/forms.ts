import { createAccount, otpToDraft } from './otp'
import type { QrDraft, QrKind } from './types'

type Values = Record<string, string>

export interface FormField {
  key: string
  label: string
  type?: 'email' | 'tel' | 'url' | 'number' | 'datetime-local' | 'select' | 'textarea'
  options?: [value: string, label: string][]
  initial?: string
  required?: boolean
}

export interface FormDefinition {
  kind: QrKind
  label: string
  fields: FormField[]
  build: (values: Values) => QrDraft
}

const LINE_BREAK = '\r\n'

const get = (values: Values, key: string) => values[key]?.trim() ?? ''
const escapeWifi = (text: string) => text.replace(/([\\;,:"])/g, '\\$1')
const escapeCard = (text: string) => text.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n')
const cleanPhone = (text: string) => text.replace(/[^\d+*#]/g, '')

function buildQuery(params: Values): string {
  const pairs = Object.entries(params).filter(([, value]) => value)
  return pairs.length ? `?${pairs.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}` : ''
}

function cardLine(name: string, value: string): string[] {
  return value ? [`${name}:${escapeCard(value)}`] : []
}

function buildWifi(values: Values): QrDraft {
  const name = values.name ?? ''
  const security = get(values, 'security')
  const password = security === 'nopass' ? '' : `P:${escapeWifi(values.password ?? '')};`
  const hidden = values.hidden === 'yes' ? 'H:true;' : ''
  const payload = `WIFI:T:${security};S:${escapeWifi(name)};${password}${hidden};`
  return { kind: 'wifi', title: name, subtitle: 'Wi-Fi network', payload }
}

function buildContact(values: Values): QrDraft {
  const [first, last, website] = [get(values, 'first'), get(values, 'last'), get(values, 'website')]
  const title = [first, last].filter(Boolean).join(' ')
  const lines = [
    'BEGIN:VCARD', 'VERSION:3.0', `N:${escapeCard(last)};${escapeCard(first)};;;`,
    ...cardLine('FN', title), ...cardLine('ORG', get(values, 'company')),
    ...cardLine('TEL', get(values, 'phone')), ...cardLine('EMAIL', get(values, 'email')),
    ...(website ? [`URL:${website}`] : []), 'END:VCARD',
  ]
  return { kind: 'contact', title, subtitle: get(values, 'company'), payload: lines.join(LINE_BREAK) }
}

function buildEmail(values: Values): QrDraft {
  const [to, subject] = [get(values, 'to'), get(values, 'subject')]
  const query = buildQuery({ subject, body: get(values, 'body') })
  return { kind: 'email', title: to, subtitle: subject, payload: `mailto:${to}${query}` }
}

function buildPhone(values: Values): QrDraft {
  const phone = get(values, 'phone')
  return { kind: 'phone', title: phone, subtitle: 'Phone number', payload: `tel:${cleanPhone(phone)}` }
}

function buildSms(values: Values): QrDraft {
  const [phone, message] = [get(values, 'phone'), get(values, 'message')]
  return { kind: 'sms', title: phone, subtitle: message, payload: `SMSTO:${cleanPhone(phone)}:${message}` }
}

function buildLocation(values: Values): QrDraft {
  const position = `${get(values, 'latitude')},${get(values, 'longitude')}`
  return { kind: 'location', title: position, subtitle: 'Location', payload: `geo:${position}` }
}

function buildEvent(values: Values): QrDraft {
  const [name, start, end] = [get(values, 'name'), get(values, 'start'), get(values, 'end')]
  if (end && end < start) throw new Error('The event ends before it starts.')
  const stamp = (time: string) => `${time.replace(/[-:]/g, '')}00`
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', ...cardLine('SUMMARY', name),
    `DTSTART:${stamp(start)}`, ...(end ? [`DTEND:${stamp(end)}`] : []),
    ...cardLine('LOCATION', get(values, 'place')), 'END:VEVENT', 'END:VCALENDAR',
  ]
  return { kind: 'event', title: name, subtitle: start.replace('T', ' '), payload: lines.join(LINE_BREAK) }
}

const phoneField: FormField = { key: 'phone', label: 'Phone number', type: 'tel', required: true }

/** Every type of QR code that can be made by hand, with its form fields. */
export const FORMS: FormDefinition[] = [
  { kind: 'otp', label: '2FA account', build: (values) => otpToDraft(createAccount(values)), fields: [
    { key: 'issuer', label: 'Service', required: true },
    { key: 'account', label: 'Account name or email' },
    { key: 'secret', label: 'Secret key', required: true },
    { key: 'digits', label: 'Digits', type: 'select', initial: '6', options: [['6', '6'], ['7', '7'], ['8', '8']] },
    { key: 'period', label: 'New code every (seconds)', type: 'number', initial: '30' },
    { key: 'algorithm', label: 'Algorithm', type: 'select', initial: 'SHA1', options: [['SHA1', 'SHA1 (most common)'], ['SHA256', 'SHA256'], ['SHA512', 'SHA512']] },
  ] },
  { kind: 'wifi', label: 'Wi-Fi network', build: buildWifi, fields: [
    { key: 'name', label: 'Network name', required: true },
    { key: 'security', label: 'Security', type: 'select', initial: 'WPA', options: [['WPA', 'WPA, WPA2 or WPA3'], ['WEP', 'WEP'], ['nopass', 'No password']] },
    { key: 'password', label: 'Password' },
    { key: 'hidden', label: 'Hidden network', type: 'select', initial: 'no', options: [['no', 'No'], ['yes', 'Yes']] },
  ] },
  { kind: 'contact', label: 'Contact', build: buildContact, fields: [
    { key: 'first', label: 'First name', required: true },
    { key: 'last', label: 'Last name' },
    { key: 'company', label: 'Company' },
    { key: 'phone', label: 'Phone number', type: 'tel' },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'website', label: 'Website', type: 'url' },
  ] },
  { kind: 'email', label: 'Email', build: buildEmail, fields: [
    { key: 'to', label: 'Send to', type: 'email', required: true },
    { key: 'subject', label: 'Subject' },
    { key: 'body', label: 'Message', type: 'textarea' },
  ] },
  { kind: 'phone', label: 'Phone number', build: buildPhone, fields: [phoneField] },
  { kind: 'sms', label: 'Text message', build: buildSms, fields: [
    phoneField,
    { key: 'message', label: 'Message', type: 'textarea' },
  ] },
  { kind: 'location', label: 'Location', build: buildLocation, fields: [
    { key: 'latitude', label: 'Latitude', type: 'number', required: true },
    { key: 'longitude', label: 'Longitude', type: 'number', required: true },
  ] },
  { kind: 'event', label: 'Calendar event', build: buildEvent, fields: [
    { key: 'name', label: 'Event name', required: true },
    { key: 'start', label: 'Starts', type: 'datetime-local', required: true },
    { key: 'end', label: 'Ends', type: 'datetime-local' },
    { key: 'place', label: 'Place' },
  ] },
]
