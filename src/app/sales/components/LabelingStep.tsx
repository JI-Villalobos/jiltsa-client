'use client'

import { getErrorMessage } from "@/app/services"
import { CreateProduct, findProductsByKeys, saveProducts } from "@/app/services/api/products"
import { EnrichedSaleItem } from "@/app/services/api/sales"
import { uniqueKeys } from "@/utils/salesUpload"
import { useEffect, useMemo, useState } from "react"
import { LuLoaderCircle } from "react-icons/lu"
import { Stat } from "./Stat"
import { errorClass, primaryButtonClass, secondaryButtonClass, selectClass } from "./styles"

interface Props {
  branchId: number
  categoryNames: string[]
  sales: EnrichedSaleItem[]
  onBack: () => void
  onNext: (categoryByKey: Map<string, string>) => void
}

// A sold key that can't be labeled from the catalog: either it has no product
// in the branch (created here with the chosen category) or its product has no
// category (only the sales take the chosen one).
type Pending = { key: string, description: string, isNew: boolean }

const LOOKUP_ERROR = 'No fue posible consultar el catálogo de productos, inténtalo más tarde'
const SAVE_ERROR = 'No fue posible registrar los productos nuevos, inténtalo más tarde'

// Only the catalog of the sold keys is fetched, not the whole branch catalog.
const catalogCategories = async (branchId: number, keys: string[]) => {
  const products = await findProductsByKeys(branchId, keys)
  return new Map(products.map((product) => [product.key, product.category?.trim() ?? '']))
}

export const LabelingStep = ({ branchId, categoryNames, sales, onBack, onNext }: Props) => {
  const keys = useMemo(() => uniqueKeys(sales), [sales])
  const [catalog, setCatalog] = useState<Map<string, string>>()
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [bulkCategory, setBulkCategory] = useState('')
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()

  useEffect(() => {
    catalogCategories(branchId, keys)
      .then(setCatalog)
      .catch((error) => setErrorMessage(getErrorMessage(error, LOOKUP_ERROR)))
  }, [branchId, keys])

  const pending = useMemo<Pending[]>(() => {
    if (!catalog) return []
    return keys
      .filter((key) => !catalog.get(key))
      .map((key) => ({
        key,
        description: sales.find((sale) => sale.key === key)!.description,
        isNew: !catalog.has(key),
      }))
  }, [catalog, keys, sales])

  if (!catalog) {
    return (
      <div className="flex flex-col gap-4">
        {errorMessage ?
          <p className={errorClass}>{errorMessage}</p> :
          <div className="flex items-center justify-center gap-2 p-6 text-mp-green">
            <LuLoaderCircle className="animate-spin" size={20} />
            <span>Consultando el catálogo...</span>
          </div>
        }
        <div>
          <button type="button" className={secondaryButtonClass} onClick={onBack}>Volver</button>
        </div>
      </div>
    )
  }

  const unlabeled = pending.filter((item) => !labels[item.key])
  const toCreate = pending.filter((item) => item.isNew)

  const applyBulk = () => {
    if (!bulkCategory) return
    setLabels((current) => ({
      ...current,
      ...Object.fromEntries(unlabeled.map((item) => [item.key, bulkCategory])),
    }))
  }

  const handleNext = async () => {
    setSaving(true)
    setErrorMessage(undefined)
    try {
      if (toCreate.length > 0) {
        // Look up again so a retry after a partial failure, or a product
        // created meanwhile, doesn't make the batch fail with a 409.
        const existing = await catalogCategories(branchId, toCreate.map((item) => item.key))
        const products: CreateProduct[] = toCreate
          .filter((item) => !existing.has(item.key))
          .map((item) => ({ key: item.key, description: item.description || undefined, category: labels[item.key], branchId }))
        if (products.length > 0) await saveProducts(products)
      }
      onNext(new Map(keys.map((key) => [key, catalog.get(key) || labels[key]])))
    } catch (error) {
      setErrorMessage(getErrorMessage(error, SAVE_ERROR))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Claves vendidas" value={keys.length} />
        <Stat label="Etiquetadas por catálogo" value={keys.length - pending.length} />
        <Stat label="Productos nuevos" value={toCreate.length} tone={toCreate.length ? 'warning' : 'default'} />
        <Stat label="Sin categoría" value={pending.length - toCreate.length} tone={pending.length - toCreate.length ? 'warning' : 'default'} />
      </div>
      {pending.length === 0 ? (
        <p className="text-sm text-mp-green">Todas las claves vendidas tienen categoría en el catálogo.</p>
      ) : categoryNames.length === 0 ? (
        <p className="rounded bg-mp-warning p-3 text-sm text-mp-strong-red">
          No hay categorías registradas. Pide a un administrador que las registre para poder etiquetar las ventas.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-mp-soft-dark">
            Asigna una categoría a cada clave. Las claves nuevas se registran en el catálogo de la sucursal con esa categoría.
          </p>
          <div className="flex gap-2">
            <label htmlFor="bulk-category" className="sr-only">Categoría para las pendientes</label>
            <select id="bulk-category" className={`${selectClass} max-w-xs`} value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)}>
              <option value="">- Categoría</option>
              {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button type="button" className={secondaryButtonClass} onClick={applyBulk} disabled={!bulkCategory || unlabeled.length === 0}>
              Aplicar a las {unlabeled.length} sin asignar
            </button>
          </div>
          <div className="max-h-[50vh] overflow-auto rounded border border-mp-strong-gray">
            <table className="w-full text-left text-sm text-mp-dark">
              <thead className="sticky top-0 bg-mp-green text-xs text-mp-white">
                <tr>
                  <th scope="col" className="px-4 py-2 font-normal">Clave</th>
                  <th scope="col" className="px-4 py-2 font-normal">Descripción</th>
                  <th scope="col" className="px-4 py-2 font-normal">Categoría</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((item) => (
                  <tr key={item.key} className="border-b border-mp-gray-soft">
                    <td className="whitespace-nowrap px-4 py-2 font-mono">
                      {item.key}
                      <span className="ml-2 rounded bg-mp-gray-soft px-1.5 py-0.5 font-sans text-[10px] uppercase text-mp-soft-dark">
                        {item.isNew ? 'Nuevo' : 'Sin categoría'}
                      </span>
                    </td>
                    <td className="px-4 py-2">{item.description}</td>
                    <td className="min-w-[12rem] px-4 py-1">
                      <select
                        aria-label={`Categoría de ${item.key}`}
                        className={selectClass}
                        value={labels[item.key] ?? ''}
                        onChange={(e) => setLabels((current) => ({ ...current, [item.key]: e.target.value }))}
                      >
                        <option value="">- Categoría</option>
                        {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={secondaryButtonClass} onClick={onBack} disabled={saving}>Volver</button>
        <button type="button" className={primaryButtonClass} onClick={handleNext} disabled={saving || unlabeled.length > 0}>
          {saving ? <LuLoaderCircle className="animate-spin" size={20} /> :
            toCreate.length > 0 ? `Registrar ${toCreate.length} productos y continuar` : 'Continuar'}
        </button>
      </div>
      {errorMessage && <p className={errorClass}>{errorMessage}</p>}
    </div>
  )
}
