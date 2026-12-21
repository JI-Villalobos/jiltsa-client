import { SaleReportItem } from "@/app/services/api/sales"
import { normalize, readFirstSheetRows, round2, toIsoDateTimeString, toNumber, XLSXParseError } from "./common"

// SICAR "Reporte General de Ventas". Each document row (Ticket) is followed by
// its item rows. Document rows line up with the header row; item rows don't
// (merged cells), so their cells are found by content:
//   PZA | 1 | [7502227870259] DOXICICLINA 100MG | $ 42.80 | $ 42.80
//   unit  qty  [key] description                  price     amount

const HEADERS = {
  document: 'DOCUMENTO',
  date: 'FECHA',
  folio: 'FOLIO',
  user: 'USUARIO',
  total: 'TOTAL',
} as const

const TICKET = 'TICKET'
const KEYED_DESCRIPTION = /^\s*\[([^\]]+)\]\s*(.*)$/

export type ParsedSalesReport = {
  items: SaleReportItem[]
  tickets: number
  // Sum of the item amounts read.
  itemsTotal: number
  // Sum of the ticket totals read.
  ticketsTotal: number
  // "Total Venta:" printed by the report, to compare against.
  reportTotal?: number
  // Lines of the same key within a ticket are merged into one (the backend
  // stores a (ticket, key) line once).
  merged: number
  // Items under documents other than Ticket (not imported).
  skippedOtherDocuments: number
}

type Columns = Record<keyof typeof HEADERS, number>

const text = (value: unknown) => String(value ?? '').trim().replace(/\s+/g, ' ')

const findHeader = (rows: unknown[][]): Columns => {
  for (const row of rows) {
    const cells = row.map(normalize)
    const columns = {} as Columns
    for (const [field, header] of Object.entries(HEADERS) as [keyof Columns, string][]) {
      columns[field] = cells.indexOf(header)
    }
    if (Object.values(columns).every((index) => index >= 0)) return columns
  }
  throw new XLSXParseError('No se encontró el encabezado del reporte de ventas (Documento, Fecha, Folio, Usuario, Total)')
}

// Value of the first non-empty cell after the one whose text is `label`.
const labeledAmount = (rows: unknown[][], label: string): number | undefined => {
  for (const row of rows) {
    const index = row.findIndex((cell) => normalize(cell) === label)
    if (index < 0) continue
    const value = row.slice(index + 1).find((cell) => text(cell) !== '')
    return toNumber(value)
  }
  return undefined
}

const toItem = (row: unknown[], rowNumber: number) => {
  const descriptionIndex = row.findIndex((cell) => typeof cell === 'string' && KEYED_DESCRIPTION.test(cell))
  if (descriptionIndex < 0) return undefined

  const [, rawKey, rawDescription] = String(row[descriptionIndex]).match(KEYED_DESCRIPTION)!
  const before = row.slice(0, descriptionIndex).filter((cell) => text(cell) !== '')
  const amounts = row.slice(descriptionIndex + 1).filter((cell) => text(cell) !== '').map(toNumber)

  const unit = text(before[0])
  const quantity = toNumber(before[1])
  const price = amounts[0]
  const total = amounts[amounts.length - 1]

  if (!unit || quantity === undefined || price === undefined || total === undefined) {
    throw new XLSXParseError(`Fila ${rowNumber}: no se pudo leer la unidad, cantidad, precio o importe del artículo`)
  }
  if (!Number.isInteger(quantity)) {
    throw new XLSXParseError(`Fila ${rowNumber}: la cantidad ${quantity} no es un número entero`)
  }

  return { unit, quantity, key: text(rawKey), description: text(rawDescription), price, total }
}

export const parseSalesReportWorkbook = (data: ArrayBuffer): ParsedSalesReport => {
  const rows = readFirstSheetRows(data)
  const columns = findHeader(rows)

  const items: SaleReportItem[] = []
  const byTicketAndKey = new Map<string, SaleReportItem>()
  let current: { isTicket: boolean, date: string, ticket: number, user: string } | undefined
  let tickets = 0
  let ticketsTotal = 0
  let merged = 0
  let skippedOtherDocuments = 0

  rows.forEach((row, index) => {
    const rowNumber = index + 1
    const date = toIsoDateTimeString(row[columns.date])
    const folio = toNumber(row[columns.folio])

    // Document row: a date and a numeric folio under their headers.
    if (date && folio !== undefined) {
      const isTicket = normalize(row[columns.document]) === TICKET
      current = { isTicket, date, ticket: folio, user: text(row[columns.user]) }
      if (isTicket) {
        tickets++
        ticketsTotal += toNumber(row[columns.total]) ?? 0
      }
      return
    }

    const item = toItem(row, rowNumber)
    if (!item) return

    if (!current) {
      throw new XLSXParseError(`Fila ${rowNumber}: artículo sin ticket`)
    }
    if (!current.isTicket) {
      skippedOtherDocuments++
      return
    }

    const id = `${current.ticket}|${item.key}`
    const existing = byTicketAndKey.get(id)
    if (existing) {
      existing.quantity += item.quantity
      existing.total = round2(existing.total + item.total)
      existing.price = existing.quantity ? round2(existing.total / existing.quantity) : existing.price
      merged++
      return
    }

    const sale: SaleReportItem = { date: current.date, ticket: current.ticket, user: current.user, ...item }
    byTicketAndKey.set(id, sale)
    items.push(sale)
  })

  if (items.length === 0) {
    throw new XLSXParseError('El reporte no contiene artículos vendidos')
  }

  return {
    items,
    tickets,
    itemsTotal: round2(items.reduce((sum, item) => sum + item.total, 0)),
    ticketsTotal: round2(ticketsTotal),
    reportTotal: labeledAmount(rows, 'TOTAL VENTA:'),
    merged,
    skippedOtherDocuments,
  }
}

export const parseSalesReportFile = async (file: File): Promise<ParsedSalesReport> =>
  parseSalesReportWorkbook(await file.arrayBuffer())
