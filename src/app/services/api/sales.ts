import axios from "axios"
import { authOptions, endPoints } from ".."
import { BatchResult } from "./products"

/**
 * A line sold, read from the SICAR "Reporte General de Ventas"; ticket data
 * (date, folio, user) is copied onto each of its items.
 */
export interface SaleReportItem {
  /** yyyy-MM-ddTHH:mm:ss */
  date: string
  ticket: number
  user: string
  unit: string
  quantity: number
  key: string
  description: string
  price: number
  total: number
}

/** A product read from the SICAR "Reporte de Inventario/Utilidad". */
export interface InventoryItem {
  key: string
  description: string
  salePrice: number
  purchasePrice: number
  margin: number
  unitUtility: number
  stock: number
  totalUtility: number
}

/**
 * A sold line with the prices of its inventory product; items missing from
 * the inventory report have no salePrice/unitUtility and cost 0.
 */
export type EnrichedSaleItem = SaleReportItem & {
  purchasePrice: number
  salePrice?: number
  unitUtility?: number
  inInventory: boolean
}

export interface CreateSale {
  branchId: number
  key: string
  description?: string
  ticket: number
  category: string
  quantity: number
  price: number
  purchasePrice: number
  approximatedUtility: number
  total: number
  /** yyyy-MM-ddTHH:mm:ss */
  timestamp: string
  user: string
}

/** All or nothing, at most 5000 lines; a (branch, ticket, key) line may be stored once (409 otherwise). */
export const saveSales = async (sales: CreateSale[]) => {
  const { data } = await axios.post<BatchResult>(endPoints.sales.createBatch, sales, authOptions())

  return data
}
