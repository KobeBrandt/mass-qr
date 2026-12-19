import { computed, ref, shallowRef } from 'vue'
import { createMatrix, type QrMatrix } from '../lib/qr'
import { errorMessage } from '../lib/result'
import type { ImportResult, QrDraft } from '../lib/types'

export interface QrItem extends QrDraft {
  id: number
  matrix: QrMatrix
}

interface Addition {
  added: QrItem[]
  duplicates: number
  problems: string[]
}

const LABEL_LENGTH = 40
let nextId = 1

function createItems(drafts: QrDraft[], existing: QrItem[]): Addition {
  const payloads = new Set(existing.map((item) => item.payload))
  const result: Addition = { added: [], duplicates: 0, problems: [] }
  for (const draft of drafts) {
    if (payloads.has(draft.payload)) {
      result.duplicates++
      continue
    }
    payloads.add(draft.payload)
    try {
      result.added.push({ ...draft, id: nextId++, matrix: createMatrix(draft.payload) })
    } catch (error) {
      result.problems.push(`${draft.title.slice(0, LABEL_LENGTH)}: ${errorMessage(error)}`)
    }
  }
  return result
}

function summarize(added: number, duplicates: number): string {
  const parts = added ? [`Added ${added} QR ${added === 1 ? 'code' : 'codes'}.`] : []
  if (duplicates) parts.push(`Skipped ${duplicates} you already have.`)
  return parts.join(' ')
}

/** Keeps the QR codes in memory only. Nothing is stored or sent. */
export function useQrItems() {
  const items = shallowRef<QrItem[]>([])
  const scannedIds = ref(new Set<number>())
  const problems = ref<string[]>([])
  const message = ref('')
  const scannedCount = computed(() => scannedIds.value.size)

  function setStatus(text: string, failures: string[]): void {
    message.value = text
    problems.value = failures
  }

  function addResult(result: ImportResult): void {
    const { added, duplicates, problems: failures } = createItems(result.drafts, items.value)
    items.value = [...items.value, ...added]
    setStatus(summarize(added.length, duplicates), [...result.problems, ...failures])
  }

  function reportError(error: unknown): void {
    setStatus('', [errorMessage(error)])
  }

  function remove(id: number): void {
    items.value = items.value.filter((item) => item.id !== id)
    scannedIds.value.delete(id)
  }

  function clear(): void {
    items.value = []
    scannedIds.value.clear()
    setStatus('', [])
  }

  return { items, scannedIds, scannedCount, problems, message, addResult, reportError, remove, clear }
}
