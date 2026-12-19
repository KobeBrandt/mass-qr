import type { ImportResult, QrDraft } from './types'

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export function mergeResults(results: ImportResult[]): ImportResult {
  return {
    drafts: results.flatMap((result) => result.drafts),
    problems: results.flatMap((result) => result.problems),
  }
}

/** Runs a parser and turns a thrown error into a readable problem. */
export function attempt(label: string, parse: () => QrDraft[]): ImportResult {
  try {
    return { drafts: parse(), problems: [] }
  } catch (error) {
    return { drafts: [], problems: [`${label}: ${errorMessage(error)}`] }
  }
}
