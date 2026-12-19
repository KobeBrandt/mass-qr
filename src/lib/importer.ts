import { parseCsv } from './csv'
import { parseCsvExport, parseJsonExport } from './exports'
import { readQrCode, type PixelImage } from './qr'
import { attempt, errorMessage, mergeResults } from './result'
import { parseText, parseValue } from './text'
import type { ImportResult } from './types'

const MAX_IMAGE_SIDE = 2400
const JSON_START = /^(?:\{|\[\s*[[{"\]])/

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('This JSON is damaged or incomplete.')
  }
}

/** Reads pasted or uploaded text: a JSON export, a CSV export, links or plain text. */
export function importText(text: string, onePerLine = true): ImportResult {
  const trimmed = text.replace(/^\uFEFF/, '').trim()
  if (!onePerLine) return parseText(trimmed, false)
  if (JSON_START.test(trimmed)) return parseJsonExport(parseJson(trimmed))
  return parseCsvExport(parseCsv(trimmed)) ?? parseText(trimmed)
}

function drawScaled(bitmap: ImageBitmap): PixelImage {
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot read images.')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

async function importImage(file: File): Promise<ImportResult> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be opened.')
  })
  const value = readQrCode(drawScaled(bitmap))
  if (!value) throw new Error('No QR code found. Crop the image so it shows one sharp code.')
  return attempt(file.name, () => parseValue(value))
}

async function importFile(file: File): Promise<ImportResult> {
  try {
    return file.type.startsWith('image/') ? await importImage(file) : importText(await file.text())
  } catch (error) {
    return { drafts: [], problems: [`${file.name}: ${errorMessage(error)}`] }
  }
}

export async function importFiles(files: File[]): Promise<ImportResult> {
  return mergeResults(await Promise.all(files.map(importFile)))
}
