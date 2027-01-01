import { strFromU8, unzipSync } from 'fflate'

/** Something in the file stops us, said in words for the person who chose it. */
export class CannotRead extends Error {}
export const MAX_ROWS = 20_000
const MAX_COLS = 120, MAX_OPEN = 60e6

/** Commas, semicolons or tabs. Quotes may hold any of them, and line breaks. */
export function csvRows(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ''), first = t.slice(0, 4000), n = (c: string) => first.split(c).length, sep = n('\t') > n(',') ? '\t' : n(';') > n(',') ? ';' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false
  const end = () => { row.push(cell.trim()); cell = '' }, line = () => { end(); if (row.length > MAX_COLS) row.length = MAX_COLS; rows.push(row); row = []; if (rows.length > MAX_ROWS + 50) throw new CannotRead(`This file has more than ${MAX_ROWS.toLocaleString('en-US')} rows. Download fewer days at a time.`) }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = '' }
    else if (c === sep) end()
    else if (c === '\n') line()
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) line()
  return rows
}

/** The comma files inside a zip, as some apps send them. */
export function zipFiles(bytes: Uint8Array): { name: string; bytes: Uint8Array }[] {
  let size = 0
  try {
    const files = unzipSync(bytes, { filter: (f) => { if (!/\.(csv|txt)$/i.test(f.name) || /(^|\/)(__MACOSX|\.)/.test(f.name)) return false; size += f.originalSize; if (size > MAX_OPEN) throw new CannotRead('This zip file is too big once opened. Add the reports one at a time.'); return true } })
    return Object.entries(files).map(([name, b]) => ({ name: name.split('/').pop()!, bytes: b }))
  } catch (e) { throw e instanceof CannotRead ? e : new CannotRead('This zip file could not be opened. It may be damaged.') }
}

const plain = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&amp;/g, '&')
const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1]!)).join('')

/** The first sheet of an Excel file that holds rows. Only values are read: no formula or macro is run. */
export function xlsxRows(bytes: Uint8Array): string[][] {
  let size = 0, files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, { filter: (f) => {
      if (!/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|styles\.xml)$/.test(f.name)) return false
      size += f.originalSize
      if (size > MAX_OPEN) throw new CannotRead('This spreadsheet is too big once opened. Save only the report and add that.')
      return true
    } })
  } catch (e) { throw e instanceof CannotRead ? e : new CannotRead('This spreadsheet could not be opened. It may be damaged.') }
  const xml = (n: string) => (files[n] ? strFromU8(files[n]) : '')
  const shared = [...xml('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]!))
  const styles = xml('xl/styles.xml'), codes = new Map([...styles.matchAll(/<numFmt\s[^>]*?numFmtId="(\d+)"[^>]*?formatCode="([^"]*)"/g)].map((m) => [+m[1]!, plain(m[2]!)]))
  const formats = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? '').matchAll(/<xf\b[^>]*>/g)].map((m) => +(/numFmtId="(\d+)"/.exec(m[0])?.[1] ?? 0))
  const sheets = Object.keys(files).filter((n) => n.startsWith('xl/worksheets/')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  for (const name of sheets) {
    const rows: string[][] = []
    for (const r of xml(name).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row: string[] = []
      for (const c of r[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1]!)?.[1], at = ref ? [...ref].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : row.length
        if (at >= MAX_COLS) continue
        const type = /\bt="(\w+)"/.exec(c[1]!)?.[1], v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1] ?? ''
        while (row.length < at) row.push('')
        row[at] = type === 's' ? shared[+v] ?? '' : type === 'inlineStr' ? texts(c[2] ?? '') : type === 'str' ? plain(v) : type === 'b' ? '' : shown(v, formats[+(/\bs="(\d+)"/.exec(c[1]!)?.[1] ?? -1)] ?? 0, codes)
      }
      rows.push(row)
      if (rows.length > MAX_ROWS + 50) throw new CannotRead(`This file has more than ${MAX_ROWS.toLocaleString('en-US')} rows. Download fewer days at a time.`)
    }
    if (rows.filter((r) => r.some((c) => c)).length > 1) return rows
  }
  throw new CannotRead('No rows were found in this spreadsheet.')
}

/** Show a stored number the way the sheet does: as a date, a month, or with its places. */
function shown(v: string, id: number, codes: Map<number, string>) {
  if (v === '' || !Number.isFinite(+v)) return v
  const code = codes.get(id) ?? ({ 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'm/d/yy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 22: 'm/d/yy h:mm' } as Record<number, string>)[id] ?? (id >= 5 && id <= 8 || id >= 37 && id <= 44 ? '0.00' : '')
  const bare = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')
  if (/[ymd]/i.test(bare) && !/[0#]/.test(bare)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(+v * 864e5)), m = String(d.getUTCMonth() + 1).padStart(2, '0'), day = String(d.getUTCDate()).padStart(2, '0')
    return /d/i.test(bare) ? `${m}/${day}/${d.getUTCFullYear()}` : `${m}/${d.getUTCFullYear()}`
  }
  // Excel keeps 5% as 0.05.
  if (bare.includes('%')) return `${+(+v * 100).toPrecision(12)}%`
  const places = /\.(0+)/.exec(bare)?.[1]?.length
  // Files often hold 12.3 where the sheet shows 12.30. Never cut off places that are there.
  const own = String(+(+v).toPrecision(15)), has = own.split('.')[1]?.length ?? 0
  return places && has <= places ? (+v).toFixed(places) : own
}
