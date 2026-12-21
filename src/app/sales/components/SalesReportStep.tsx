'use client'

import { formatAmount } from "@/utils/formatAmount"
import { MAX_SALES_BATCH } from "@/utils/salesUpload"
import { parseSalesReportFile, ParsedSalesReport } from "@/utils/xlsx/sales-report-parser"
import { useState } from "react"
import { FileDropzone } from "./FileDropzone"
import { Stat } from "./Stat"
import { errorClass, primaryButtonClass, secondaryButtonClass } from "./styles"

interface Props {
  onNext: (report: ParsedSalesReport) => void
}

const PARSE_ERROR = 'No fue posible extraer información del archivo, revisa que sea el Reporte General de Ventas'

export const SalesReportStep = ({ onNext }: Props) => {
  const [report, setReport] = useState<ParsedSalesReport>()
  const [reading, setReading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()

  const handleFile = async (file: File) => {
    setReading(true)
    setErrorMessage(undefined)
    try {
      const parsed = await parseSalesReportFile(file)
      if (parsed.items.length > MAX_SALES_BATCH) {
        setErrorMessage(`El reporte tiene ${parsed.items.length} líneas; el máximo por carga es ${MAX_SALES_BATCH}. Genera el reporte por un periodo más corto`)
        return
      }
      setReport(parsed)
    } catch (error) {
      setErrorMessage(error instanceof Error && error.name === 'XLSXParseError' ? error.message : PARSE_ERROR)
    } finally {
      setReading(false)
    }
  }

  if (!report) {
    return (
      <div className="flex w-full max-w-xl flex-col gap-4 self-center">
        <FileDropzone
          onFile={handleFile}
          accept=".xlsx,.xls"
          pending={reading}
          hint="Reporte General de Ventas de SICAR (.xlsx) con detalle"
        />
        {errorMessage && <p className={errorClass}>{errorMessage}</p>}
      </div>
    )
  }

  const mismatch = report.reportTotal !== undefined && Math.abs(report.reportTotal - report.itemsTotal) >= 0.01

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tickets" value={report.tickets} />
        <Stat label="Líneas" value={report.items.length} />
        <Stat label="Total artículos" value={formatAmount(report.itemsTotal)} />
        <Stat
          label="Total Venta del reporte"
          value={report.reportTotal === undefined ? '—' : formatAmount(report.reportTotal)}
          tone={mismatch ? 'warning' : 'default'}
        />
      </div>
      <div className="flex flex-col gap-1 text-xs text-mp-soft-dark">
        {mismatch && (
          <p className="text-mp-strong-red">
            La suma de los artículos no coincide con el Total Venta del reporte; revisa que el archivo esté completo antes de continuar
          </p>
        )}
        {report.merged > 0 && <p>Se unieron {report.merged} líneas con la misma clave dentro de un ticket</p>}
        {report.skippedOtherDocuments > 0 && <p>Se omiten {report.skippedOtherDocuments} artículos de documentos que no son Ticket</p>}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={secondaryButtonClass} onClick={() => setReport(undefined)}>Elegir otro archivo</button>
        <button type="button" className={primaryButtonClass} onClick={() => onNext(report)}>Continuar</button>
      </div>
    </div>
  )
}
