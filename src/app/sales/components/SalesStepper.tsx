'use client'

import clsx from "clsx"
import { LuCheck } from "react-icons/lu"

export const SALES_STEPS = ['Reporte de ventas', 'Reporte de inventario', 'Etiquetado', 'Guardar'] as const

interface Props {
  /** 0-based step the user is on; steps before it are done. The step count means all done. */
  current: number
}

export const SalesStepper = ({ current }: Props) => (
  <ol className="flex w-full items-center justify-between text-xs">
    {SALES_STEPS.map((label, index) => {
      const done = index < current
      const active = index === current
      return (
        <li key={label} aria-current={active ? 'step' : undefined} className="flex flex-1 items-center last:flex-none">
          <div className="flex items-center gap-2">
            <span className={clsx(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm",
              {
                "bg-mp-green text-mp-white border-mp-green": done,
                "border-mp-blue text-mp-blue": active,
                "border-mp-strong-gray text-mp-soft-dark": !done && !active
              }
            )}>
              {done ? <LuCheck size={16} /> : index + 1}
            </span>
            <span className={clsx({ "text-mp-green": done, "text-mp-blue": active, "text-mp-soft-dark": !done && !active })}>
              {label}
            </span>
          </div>
          {index < SALES_STEPS.length - 1 && (
            <div className={clsx("mx-2 h-0.5 flex-1 rounded", done ? "bg-mp-green" : "bg-mp-strong-gray")} />
          )}
        </li>
      )
    })}
  </ol>
)
