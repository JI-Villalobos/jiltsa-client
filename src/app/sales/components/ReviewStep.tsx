'use client'

import { getErrorMessage } from "@/app/services"
import { EnrichedSaleItem, saveSales } from "@/app/services/api/sales"
import { formatAmount } from "@/utils/formatAmount"
import { approximatedUtility, isAdminUser, SHIFT_USERS, toCreateSale } from "@/utils/salesUpload"
import { round2 } from "@/utils/xlsx/common"
import clsx from "clsx"
import { useMemo, useState } from "react"
import { LuLoaderCircle } from "react-icons/lu"
import { Stat } from "./Stat"
import { errorClass, primaryButtonClass, secondaryButtonClass, selectClass } from "./styles"

interface Props {
  branchId: number
  branchName: string
  sales: EnrichedSaleItem[]
  categoryByKey: Map<string, string>
  onBack: () => void
  onSaved: (saved: number) => void
}

const SAVE_ERROR = 'No fue posible guardar las ventas, inténtalo más tarde'

// Rendering thousands of rows makes the page sluggish; the totals cover them all.
const PREVIEW_ROWS = 300

const time = (date: string) => date.replace('T', ' ').slice(0, 16)

export const ReviewStep = ({ branchId, branchName, sales, categoryByKey, onBack, onSaved }: Props) => {
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()
  // Shift chosen for each "Admin" line, by its index in `sales`.
  const [shiftByIndex, setShiftByIndex] = useState<Record<number, string>>({})
  const [onlyAdmin, setOnlyAdmin] = useState(false)

  // The report lines with the user corrections applied; these are what get saved.
  const corrected = useMemo(
    () => sales.map((sale, index) => shiftByIndex[index] ? { ...sale, user: shiftByIndex[index] } : sale),
    [sales, shiftByIndex],
  )

  const adminIndexes = useMemo(() => sales.flatMap((sale, index) => isAdminUser(sale.user) ? [index] : []), [sales])
  const pendingAdmin = adminIndexes.filter((index) => !shiftByIndex[index]).length

  const totals = useMemo(() => ({
    amount: round2(sales.reduce((sum, sale) => sum + sale.total, 0)),
    utility: round2(sales.reduce((sum, sale) => sum + approximatedUtility(sale), 0)),
    withoutInventory: sales.filter((sale) => !sale.inInventory).length,
  }), [sales])

  const visibleIndexes = (onlyAdmin ? adminIndexes : sales.map((_, index) => index)).slice(0, PREVIEW_ROWS)
  const visibleTotal = onlyAdmin ? adminIndexes.length : sales.length

  const handleSave = async () => {
    setSaving(true)
    setErrorMessage(undefined)
    try {
      const result = await saveSales(corrected.map((sale) => toCreateSale(sale, branchId, categoryByKey.get(sale.key)!)))
      onSaved(result.saved)
    } catch (error) {
      setErrorMessage(getErrorMessage(error, SAVE_ERROR))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Líneas" value={sales.length} />
        <Stat label="Total" value={formatAmount(totals.amount)} />
        <Stat label="Utilidad aprox." value={formatAmount(totals.utility)} />
        <Stat label="Sin inventario" value={totals.withoutInventory} tone={totals.withoutInventory ? 'warning' : 'default'} />
      </div>
      {adminIndexes.length > 0 && (
        <div role="status" className="flex items-center justify-between gap-2 rounded bg-mp-warning p-3 text-xs text-mp-strong-red">
          <p>
            {pendingAdmin > 0 ?
              `Detectamos ${pendingAdmin} artículos cuyo usuario es Admin, modifícalos asignando el turno correcto.` :
              `Se asignó un turno a los ${adminIndexes.length} artículos cuyo usuario era Admin.`}
          </p>
          <label className="flex items-center gap-2 whitespace-nowrap">
            <input type="checkbox" checked={onlyAdmin} onChange={(e) => setOnlyAdmin(e.target.checked)} />
            Mostrar solo Admin
          </label>
        </div>
      )}
      <div className="max-h-[55vh] overflow-auto rounded border border-mp-strong-gray">
        <table className="w-full text-left text-xs text-mp-dark">
          <thead className="sticky top-0 bg-mp-green text-mp-white">
            <tr>
              <th scope="col" className="px-3 py-2 font-normal">Fecha</th>
              <th scope="col" className="px-3 py-2 font-normal">Folio</th>
              <th scope="col" className="px-3 py-2 font-normal">Usuario</th>
              <th scope="col" className="px-3 py-2 font-normal">Clave</th>
              <th scope="col" className="px-3 py-2 font-normal">Descripción</th>
              <th scope="col" className="px-3 py-2 font-normal">Categoría</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Cant.</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Precio</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Importe</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">P. compra</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">P. venta</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Utilidad</th>
            </tr>
          </thead>
          <tbody>
            {visibleIndexes.map((index) => {
              const sale = sales[index]
              const isAdmin = isAdminUser(sale.user)
              const pending = isAdmin && !shiftByIndex[index]
              return (
                <tr
                  key={index}
                  className={clsx("border-b border-mp-gray-soft", pending ? "bg-mp-warning" : !sale.inInventory && "bg-mp-gray-soft")}
                >
                  <td className="whitespace-nowrap px-3 py-2">{time(sale.date)}</td>
                  <td className="px-3 py-2">{sale.ticket}</td>
                  <td className={clsx("whitespace-nowrap px-3", isAdmin ? "min-w-[9rem] py-1" : "py-2")}>
                    {isAdmin ?
                      <select
                        aria-label={`Usuario de la línea ${sale.ticket} ${sale.key}`}
                        className={selectClass}
                        value={shiftByIndex[index] ?? ''}
                        onChange={(e) => setShiftByIndex((current) => ({ ...current, [index]: e.target.value }))}
                      >
                        <option value="">{sale.user}</option>
                        {SHIFT_USERS.map((shift) => <option key={shift} value={shift}>{shift}</option>)}
                      </select> :
                      sale.user}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono">{sale.key}</td>
                  <td className="min-w-[12rem] px-3 py-2">{sale.description}</td>
                  <td className="whitespace-nowrap px-3 py-2">{categoryByKey.get(sale.key)}</td>
                  <td className="px-3 py-2 text-right">{sale.quantity}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatAmount(sale.price)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatAmount(sale.total)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {sale.inInventory ? formatAmount(sale.purchasePrice) : <span className="text-mp-strong-red" title="Sin inventario">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{sale.salePrice === undefined ? '—' : formatAmount(sale.salePrice)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatAmount(approximatedUtility(sale))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {visibleTotal > PREVIEW_ROWS && <p className="text-xs text-mp-soft-dark">Mostrando {PREVIEW_ROWS} de {visibleTotal} líneas; se guardan todas.</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={secondaryButtonClass} onClick={onBack} disabled={saving}>Volver</button>
        <button type="button" className={primaryButtonClass} onClick={handleSave} disabled={saving || pendingAdmin > 0}>
          {saving ? <LuLoaderCircle className="animate-spin" size={20} /> : `Guardar ${sales.length} ventas en ${branchName}`}
        </button>
      </div>
      {errorMessage && <p className={errorClass}>{errorMessage}</p>}
    </div>
  )
}
