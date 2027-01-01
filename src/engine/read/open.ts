import { CannotRead, csvRows, xlsxRows, zipFiles } from "./sheet.ts";

export type Sheet = { name: string; rows: string[][] };
/** Text as it was saved: UTF-8, or the older Windows letters that Excel still writes. */
export function textOf(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}
const starts = (b: Uint8Array, ...x: number[]) => x.every((v, i) => b[i] === v);
/** Opens an export by what its bytes are, not by its name. A zip may hold several. */
export function openFile(bytes: Uint8Array, name: string): Sheet[] {
  if (!bytes.length) throw new CannotRead("That file is empty.");
  if (starts(bytes, 0x50, 0x4b)) {
    if (/\.xls[xm]$/i.test(name)) return [{ name, rows: xlsxRows(bytes) }];
    const inside = zipFiles(bytes);
    if (inside.length) return inside.slice(0, 30).map((f) => ({ name: f.name, rows: csvRows(textOf(f.bytes)) })).filter((s) => s.rows.length > 1);
    try { return [{ name, rows: xlsxRows(bytes) }]; } catch { throw new CannotRead("This zip file holds no export we can read. Look for the CSV file in it."); }
  }
  if (starts(bytes, 0x25, 0x50, 0x44, 0x46)) throw new CannotRead("This is a PDF. Download the same figures as CSV or Excel and add that.");
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) throw new CannotRead("This is an older Excel file (.xls). Open it, save it as .xlsx or CSV, and add that.");
  const text = textOf(bytes);
  if (text.includes("\u0000")) throw new CannotRead("We can't read that kind of file. Use a CSV or Excel export from the monitoring portal.");
  return [{ name, rows: csvRows(text) }];
}
