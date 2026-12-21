'use client'

import { EnrichedSaleItem, SaleReportItem } from "@/app/services/api/sales"
import { enrichSales, uniqueKeys } from "@/utils/salesUpload"
import { parseInventoryReportFile } from "@/utils/xlsx/inventory-report-parser"
import { useState } from "react"
import { FileDropzone } from "./FileDropzone"
import { Stat } from "./Stat"
import { errorClass, primaryButtonClass, secondaryButtonClass } from "./styles"

interface Props {
  items: SaleReportItem[]
  onBack: () => void
  onNext: (sales: EnrichedSaleItem[]) => void
}

const PARSE_ERROR = 'No fue posible extraer información del archivo, revisa que sea el Reporte de Inventario/Utilidad'

export const InventoryReportStep = ({ items, onBack, onNext }: Props) => {
  const [sales, setSales] = useState<EnrichedSaleItem[]>()
  const [reading, setReading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()

  const handleFile = async (file: File) => {
    setReading(true)
    setErrorMessage(undefined)
    try {
      const inventory = await parseInventoryReportFile(file)
      setSales(enrichSales(items, inventory.items))
    } catch (error) {
      setErrorMessage(error instanceof Error && error.name === 'XLSXParseError' ? error.message : PARSE_ERROR)
    } finally {
      setReading(false)
    }
  }

  if (!sales) {
    return (
      <div className="flex w-full max-w-xl flex-col gap-4 self-center">
        <FileDropzone
          onFile={handleFile}
          accept=".xlsx,.xls"
          pending={reading}
          hint="Reporte de Inventario/Utilidad de SICAR (.xlsx)"
        />
        {errorMessage && <p className={errorClass}>{errorMessage}</p>}
        <div>
          <button type="button" className={secondaryButtonClass} onClick={onBack}>Volver</button>
        </div>
      </div>
    )
  }

  const missing = sales.filter((sale) => !sale.inInventory)
  const missingProducts = uniqueKeys(missing).map((key) => missing.find((sale) => sale.key === key)!)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Líneas con inventario" value={sales.length - missing.length} />
        <Stat label="Líneas sin inventario" value={missing.length} tone={missing.length ? 'warning' : 'default'} />
      </div>
      {missingProducts.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-mp-soft-dark">
            Estos productos no están en el reporte de inventario; sus ventas se guardan con costo y utilidad en 0
          </p>
          <ul className="max-h-60 overflow-y-auto rounded border border-mp-strong-gray text-sm text-mp-dark">
            {missingProducts.map((sale) => (
              <li key={sale.key} className="flex gap-3 border-b border-mp-gray-soft px-3 py-2 last:border-b-0">
                <span className="whitespace-nowrap font-mono">{sale.key}</span>
                <span className="truncate text-mp-soft-dark">{sale.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={secondaryButtonClass} onClick={() => setSales(undefined)}>Elegir otro archivo</button>
        <button type="button" className={primaryButtonClass} onClick={() => onNext(sales)}>Continuar</button>
      </div>
    </div>
  )
}
