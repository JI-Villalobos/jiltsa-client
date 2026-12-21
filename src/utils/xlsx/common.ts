import { read, utils, SSF } from "xlsx"

// Helpers shared by the SICAR report parsers.

export class XLSXParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'XLSXParseError'
  }
}

/** Case/accent-insensitive key used to match headers and enum-like cells. */
export const normalize = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toUpperCase()

export const toNumber = (value: unknown) => {
  if (typeof value === 'number') return value
  const parsed = parseFloat(String(value ?? '').replace(/[$,\s]/g, ''))
  return Number.isNaN(parsed) ? undefined : parsed
}

export const round2 = (value: number) => Math.round(value * 100) / 100

const pad = (n: number) => String(n).padStart(2, '0')

const toIsoDate = (y: number, m: number, d: number) => {
  // Reject impossible dates such as 31/02 rather than letting Date roll them over.
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return undefined
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Converts a date cell to an ISO local datetime keeping the time of day
 * (yyyy-MM-ddTHH:mm:ss). Supports Excel serial numbers and JS Dates.
 */
export const toIsoDateTimeString = (value: unknown): string | undefined => {
  if (value instanceof Date) {
    const date = toIsoDate(value.getFullYear(), value.getMonth() + 1, value.getDate())
    return date && `${date}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`
  }

  if (typeof value === 'number') {
    const parsed = SSF.parse_date_code(value)
    if (!parsed) return undefined
    const date = toIsoDate(parsed.y, parsed.m, parsed.d)
    return date && `${date}T${pad(parsed.H)}:${pad(parsed.M)}:${pad(Math.floor(parsed.S))}`
  }

  return undefined
}

/**
 * Reads the first sheet as raw rows (arrays of cells, null when empty), for
 * report layouts whose rows don't share a header (merged cells, page breaks).
 */
export const readFirstSheetRows = (data: ArrayBuffer): unknown[][] => {
  const workbook = read(data, { type: 'array' })
  const sheetName = workbook.SheetNames[0]

  if (!sheetName) {
    throw new XLSXParseError('El archivo no contiene hojas')
  }

  return utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: null, raw: true, blankrows: false })
}
