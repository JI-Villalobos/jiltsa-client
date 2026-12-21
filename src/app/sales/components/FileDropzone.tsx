'use client'

import clsx from "clsx"
import { DragEvent, useId, useState } from "react"
import { LuCloudUpload, LuLoaderCircle } from "react-icons/lu"

interface Props {
  onFile: (file: File) => void
  accept?: string
  pending?: boolean
  hint?: string
}

// File picker: click to browse or drop a file on it. The file is handed over
// as soon as it is chosen, there is no separate upload step.
export const FileDropzone = ({ onFile, accept, pending, hint }: Props) => {
  const id = useId()
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && !pending) onFile(file)
  }

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={clsx(
        "flex min-h-[12rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors",
        "focus-within:border-mp-blue",
        dragging ? "border-mp-blue bg-mp-blue/10" : "border-mp-strong-gray bg-mp-white hover:border-mp-green hover:bg-mp-gray-soft",
        pending && "pointer-events-none opacity-60"
      )}
    >
      {pending ? <LuLoaderCircle size={32} className="animate-spin text-mp-green" /> : <LuCloudUpload size={40} className="text-mp-green" />}
      <span className="text-sm text-mp-dark">{pending ? "Leyendo archivo..." : "Haz clic para elegir un archivo o arrástralo aquí"}</span>
      {hint && <span className="text-xs text-mp-soft-dark">{hint}</span>}
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={pending}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          // Clear it so choosing the same file again (after fixing it) fires onChange.
          e.currentTarget.value = ''
          if (file) onFile(file)
        }}
      />
    </label>
  )
}
