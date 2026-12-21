import axios from "axios"
import { authOptions, endPoints } from ".."

export interface Category {
  id: number
  categoryName: string
}

/** Ordered by name. Categories are created from the admin app. */
export const getCategories = async () => {
  const { data } = await axios.get<Category[]>(endPoints.categories.getAll, authOptions())

  return data
}
