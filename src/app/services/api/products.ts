import axios from "axios"
import { authOptions, endPoints } from ".."

export interface Product {
  id: number
  key: string
  category?: string
  description?: string
  branchId: number
}

export type CreateProduct = Omit<Product, 'id'>

export interface BatchResult {
  saved: number
}

/** All or nothing, at most 5000 products; a key may appear once per branch (409 otherwise). */
export const saveProducts = async (products: CreateProduct[]) => {
  const { data } = await axios.post<BatchResult>(endPoints.products.createBatch, products, authOptions())

  return data
}

/**
 * At most 5000 keys; repeated keys are ignored and keys without a product are left
 * out of the result, so callers find the missing ones by diffing against `keys`.
 */
export const findProductsByKeys = async (branchId: number, keys: string[]) => {
  const { data } = await axios.post<Product[]>(endPoints.products.lookup(branchId), keys, authOptions())

  return data
}
