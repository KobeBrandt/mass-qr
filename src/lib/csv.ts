const TOKEN = /("(?:[^"]|"")*"|[^",\r\n]*)(,|\r?\n|$)/gy

function unquote(cell: string): string {
  return cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell
}

/** Parses comma separated text, including quoted cells with line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  for (const [match, cell = '', separator] of text.matchAll(TOKEN)) {
    if (!match && !row.length) break
    row.push(unquote(cell))
    if (separator === ',') continue
    rows.push(row)
    row = []
  }
  return rows
}
