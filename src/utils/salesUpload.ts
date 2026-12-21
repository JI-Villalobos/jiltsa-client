import { CreateSale, EnrichedSaleItem, InventoryItem, SaleReportItem } from "@/app/services/api/sales"
import { round2 } from "./xlsx/common"

// Pure steps of the sales upload, shared by the wizard components.

/** The API saves at most this many lines per batch. */
export const MAX_SALES_BATCH = 5000

/**
 * Adds the inventory prices to each sold line. Items missing from the
 * inventory report (e.g. TA, services) cost 0.
 */
export const enrichSales = (items: SaleReportItem[], inventory: Map<string, InventoryItem>): EnrichedSaleItem[] =>
  items.map((item) => {
    const product = inventory.get(item.key)
    return product ?
      { ...item, purchasePrice: product.purchasePrice, salePrice: product.salePrice, unitUtility: product.unitUtility, inInventory: true } :
      { ...item, purchasePrice: 0, inInventory: false }
  })

/**
 * Uses the price actually charged, so discounts lower the utility; lines
 * without inventory get no utility rather than counting their whole amount.
 */
export const approximatedUtility = (item: EnrichedSaleItem) =>
  item.inInventory ? round2((item.price - item.purchasePrice) * item.quantity) : 0

export const toCreateSale = (item: EnrichedSaleItem, branchId: number, category: string): CreateSale => ({
  branchId,
  key: item.key,
  description: item.description || undefined,
  ticket: item.ticket,
  category,
  quantity: item.quantity,
  price: item.price,
  purchasePrice: item.purchasePrice,
  approximatedUtility: approximatedUtility(item),
  total: item.total,
  timestamp: item.date,
  user: item.user,
})

export const uniqueKeys = (items: { key: string }[]) => Array.from(new Set(items.map((item) => item.key)))

/**
 * SICAR attributes a sale to "Admin" while the seller runs an operation that
 * needs administrator privileges; those lines must be reassigned to a shift.
 */
export const SHIFT_USERS = ['TURNO 1', 'TURNO 2', 'TURNO 3']

export const isAdminUser = (user: string) => user.trim().toLowerCase() === 'admin'
