'use client'

import { useEffect, useState } from "react"
import { LuLoaderCircle } from "react-icons/lu"
import Layout from "../layouts/Layout"
import { failedRequestFrom, initialStatus, pendingRequest } from "../services"
import { Branch, getBranchById } from "../services/api/branches"
import { getCategories } from "../services/api/categories"
import { getBranchId } from "@/utils/appStorage"
import { SalesUploadWizard } from "./components/SalesUploadWizard"

const LOAD_ERROR = 'No se pudo cargar la información de la sucursal. Intenta nuevamente más tarde.'

export default function Sales() {
  // The branch is the one of the session; it is never chosen here.
  const [branch, setBranch] = useState<Branch>()
  const [categoryNames, setCategoryNames] = useState<string[]>([])
  const [status, setStatus] = useState(pendingRequest)

  useEffect(() => {
    const branchId = getBranchId()
    if (!branchId) {
      setStatus(failedRequestFrom(undefined, 'No hay una sucursal asociada a la sesión. Inicia sesión nuevamente.'))
      return
    }
    Promise.all([getBranchById(branchId), getCategories()])
      .then(([branch, categories]) => {
        setBranch(branch)
        setCategoryNames(categories.map((category) => category.categoryName))
        setStatus(initialStatus)
      })
      .catch((e) => {
        setStatus(failedRequestFrom(e, LOAD_ERROR))
      })
  }, [])

  return (
    <Layout>
      <div className="flex w-11/12 flex-col gap-4 py-6">
        <h1 className="text-lg text-mp-blue">
          Registro de ventas{branch && <span className="text-mp-green"> · {branch.name}</span>}
        </h1>
        {status.onLoading ? (
          <div className="mt-6 flex items-center justify-center gap-2 text-mp-green">
            <LuLoaderCircle className="animate-spin" size={20} />
            <span>Cargando...</span>
          </div>
        ) : status.onError || !branch ? (
          <p className="mt-6 text-center text-sm text-mp-error">{status.message ?? LOAD_ERROR}</p>
        ) : (
          <SalesUploadWizard branchId={branch.id} branchName={branch.name} categoryNames={categoryNames} />
        )}
      </div>
    </Layout>
  )
}
