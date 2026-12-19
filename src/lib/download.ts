import { zipSync } from 'fflate'
import { createMatrix, matrixToPixels, matrixToSvg } from './qr'
import type { QrDraft } from './types'

const MAX_NAME_LENGTH = 60
const REVOKE_DELAY_MS = 10_000

export function fileName(draft: QrDraft): string {
  const name = [draft.title, draft.kind === 'otp' ? draft.subtitle : ''].filter(Boolean).join(' ')
  const safe = name.replace(/[^\p{L}\p{N}@._ -]+/gu, '-').slice(0, MAX_NAME_LENGTH)
  return safe.replace(/^[-. ]+|[-. ]+$/g, '') || 'qr-code'
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
}

async function createPng(payload: string): Promise<Blob> {
  const pixels = matrixToPixels(createMatrix(payload))
  const canvas = document.createElement('canvas')
  canvas.width = pixels.width
  canvas.height = pixels.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot create images.')
  const image = context.createImageData(pixels.width, pixels.height)
  image.data.set(pixels.data)
  context.putImageData(image, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
  if (!blob) throw new Error('The image could not be created.')
  return blob
}

export async function downloadPng(draft: QrDraft): Promise<void> {
  saveBlob(await createPng(draft.payload), `${fileName(draft)}.png`)
}

export function downloadSvg(draft: QrDraft): void {
  const svg = matrixToSvg(createMatrix(draft.payload))
  saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `${fileName(draft)}.svg`)
}

export async function downloadZip(drafts: QrDraft[]): Promise<void> {
  const width = String(drafts.length).length
  const files: Record<string, Uint8Array> = {}
  for (const [index, draft] of drafts.entries()) {
    const png = await createPng(draft.payload)
    const position = String(index + 1).padStart(width, '0')
    files[`${position} ${fileName(draft)}.png`] = new Uint8Array(await png.arrayBuffer())
  }
  saveBlob(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }), 'qr-codes.zip')
}
