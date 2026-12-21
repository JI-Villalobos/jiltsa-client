import clsx from "clsx"

interface Props {
  label: string
  value: string | number
  tone?: 'default' | 'warning'
}

export const Stat = ({ label, value, tone = 'default' }: Props) => (
  <div className={clsx(
    "rounded-lg border px-4 py-3 shadow-sm",
    tone === 'warning' ? "border-mp-strong-red/20 bg-mp-warning" : "border-mp-green/20 bg-mp-white"
  )}>
    <p className="text-xs uppercase tracking-wide text-mp-soft-dark">{label}</p>
    <p className={clsx("text-lg", tone === 'warning' ? "text-mp-strong-red" : "text-mp-blue")}>{value}</p>
  </div>
)
