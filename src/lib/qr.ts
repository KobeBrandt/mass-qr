import jsQR from 'jsqr'
import { encode } from 'uqr'

const QUIET_ZONE = 4
const PNG_MIN_SIZE = 600
const CHANNELS = 4
const COLOR_CHANNELS = 3
const WHITE = 255

export interface QrMatrix {
  size: number
  data: boolean[][]
}

/** Raw RGBA pixels, compatible with the browser's ImageData. */
export interface PixelImage {
  data: Uint8ClampedArray
  width: number
  height: number
}

export function createMatrix(payload: string): QrMatrix {
  try {
    return encode(payload, { ecc: 'L', boostEcc: true, border: QUIET_ZONE })
  } catch {
    throw new Error('this is too long to fit in one QR code')
  }
}

export function matrixToPath(matrix: QrMatrix): string {
  return matrix.data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('')
}

export function matrixToSvg(matrix: QrMatrix): string {
  const { size } = matrix
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`
    + `<path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${matrixToPath(matrix)}"/></svg>`
}

export function matrixToPixels(matrix: QrMatrix): PixelImage {
  const scale = Math.ceil(PNG_MIN_SIZE / matrix.size)
  const width = matrix.size * scale
  const data = new Uint8ClampedArray(width * width * CHANNELS).fill(WHITE)
  for (let index = 0; index < width * width; index++) {
    const y = Math.floor(index / width / scale)
    const x = Math.floor((index % width) / scale)
    if (matrix.data[y]?.[x]) data.fill(0, index * CHANNELS, index * CHANNELS + COLOR_CHANNELS)
  }
  return { data, width, height: width }
}

/** Reads the QR code in an image, or returns null when there is none. */
export function readQrCode(image: PixelImage): string | null {
  return jsQR(image.data, image.width, image.height)?.data || null
}
