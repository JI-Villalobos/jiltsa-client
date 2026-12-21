'use client'

import { EnrichedSaleItem } from "@/app/services/api/sales"
import { ParsedSalesReport } from "@/utils/xlsx/sales-report-parser"
import { useState } from "react"
import { InventoryReportStep } from "./InventoryReportStep"
import { LabelingStep } from "./LabelingStep"
import { ReviewStep } from "./ReviewStep"
import { SalesReportStep } from "./SalesReportStep"
import { SalesStepper } from "./SalesStepper"
import { primaryButtonClass } from "./styles"

interface Props {
  branchId: number
  branchName: string
  categoryNames: string[]
}

// Sales report -> inventory report (prices) -> labeling (categories from the
// branch catalog, creating missing products) -> save. Everything is read in
// the browser; only the catalog lookup and the final saves reach the API.
type State =
  | { step: 0 }
  | { step: 1, report: ParsedSalesReport }
  | { step: 2, report: ParsedSalesReport, sales: EnrichedSaleItem[] }
  | { step: 3, report: ParsedSalesReport, sales: EnrichedSaleItem[], categoryByKey: Map<string, string> }
  | { step: 4, saved: number }

export const SalesUploadWizard = ({ branchId, branchName, categoryNames }: Props) => {
  const [state, setState] = useState<State>({ step: 0 })

  return (
    <div className="flex w-full flex-col gap-6">
      <SalesStepper current={state.step} />
      {state.step === 0 && <SalesReportStep onNext={(report) => setState({ step: 1, report })} />}
      {state.step === 1 && (
        <InventoryReportStep
          items={state.report.items}
          onBack={() => setState({ step: 0 })}
          onNext={(sales) => setState({ step: 2, report: state.report, sales })}
        />
      )}
      {state.step === 2 && (
        <LabelingStep
          branchId={branchId}
          categoryNames={categoryNames}
          sales={state.sales}
          onBack={() => setState({ step: 1, report: state.report })}
          onNext={(categoryByKey) => setState({ ...state, step: 3, categoryByKey })}
        />
      )}
      {state.step === 3 && (
        <ReviewStep
          branchId={branchId}
          branchName={branchName}
          sales={state.sales}
          categoryByKey={state.categoryByKey}
          onBack={() => setState({ step: 2, report: state.report, sales: state.sales })}
          onSaved={(saved) => setState({ step: 4, saved })}
        />
      )}
      {state.step === 4 && (
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-mp-green">Se guardaron {state.saved} ventas en {branchName}.</p>
          <button type="button" className={primaryButtonClass} onClick={() => setState({ step: 0 })}>Cargar otro reporte</button>
        </div>
      )}
    </div>
  )
}
