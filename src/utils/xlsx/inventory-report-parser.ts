import { InventoryItem } from "@/app/services/api/sales"
import { normalize, readFirstSheetRows, toNumber, XLSXParseError } from "./common"

// SICAR "Reporte de Inventario/Utilidad". Product rows line up with the header
// row. A description too long for its cell continues on the next row with an
// empty key, and page headers/footers repeat in between.

const HEADERS = {
  key: ['CLAVE'],
  description: ['DESCRIPCION'],
  salePrice: ['PRECIO V.', 'PRECIO VENTA'],
  purchasePrice: ['PRECIO C.', 'PRECIO COMPRA'],
  margin: ['MARGEN %', 'MARGEN'],
  unitUtility: ['UTILIDAD UNI.', 'UTILIDAD UNITARIA'],
  stock: ['EXIS', 'EXISTENCIA'],
  totalUtility: ['UTILIDAD TOTAL'],
} as const

type Field = keyof typeof HEADERS
type Columns = Record<Field, number>

const text = (value: unknown) => String(value ?? '').trim().replace(/\s+/g, ' ')

const findHeader = (rows: unknown[][]): { columns: Columns, headerRow: number } => {
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const cells = rows[rowIndex].map(normalize)
    const columns = {} as Columns
    for (const [field, headers] of Object.entries(HEADERS) as [Field, readonly string[]][]) {
      columns[field] = cells.findIndex((cell) => headers.includes(cell))
    }
    if (Object.values(columns).every((index) => index >= 0)) return { columns, headerRow: rowIndex }
  }
  throw new XLSXParseError('No se encontró el encabezado del reporte de inventario (Clave, Descripción, Precio V., Precio C., ...)')
}

export type ParsedInventory = {
  // By key; a key repeated in the report keeps its first row.
  items: Map<string, InventoryItem>
}

export const parseInventoryReportWorkbook = (data: ArrayBuffer): ParsedInventory => {
  const rows = readFirstSheetRows(data)
  const { columns, headerRow } = findHeader(rows)
  const items = new Map<string, InventoryItem>()
  // The product a continuation row belongs to; cleared by any other row.
  let last: InventoryItem | undefined

  for (const row of rows.slice(headerRow + 1)) {
    const key = text(row[columns.key])
    const description = text(row[columns.description])
    const salePrice = toNumber(row[columns.salePrice])

    if (key && salePrice !== undefined && normalize(key) !== 'CLAVE') {
      const item: InventoryItem = {
        key,
        description,
        salePrice,
        purchasePrice: toNumber(row[columns.purchasePrice]) ?? 0,
        margin: toNumber(row[columns.margin]) ?? 0,
        unitUtility: toNumber(row[columns.unitUtility]) ?? 0,
        stock: toNumber(row[columns.stock]) ?? 0,
        totalUtility: toNumber(row[columns.totalUtility]) ?? 0,
      }
      if (!items.has(key)) items.set(key, item)
      last = item
    } else if (!key && description && salePrice === undefined && last) {
      last.description = `${last.description} ${description}`
    } else {
      last = undefined
    }
  }

  if (items.size === 0) {
    throw new XLSXParseError('El reporte de inventario no contiene productos')
  }

  return { items }
}

export const parseInventoryReportFile = async (file: File): Promise<ParsedInventory> =>
  parseInventoryReportWorkbook(await file.arrayBuffer())
