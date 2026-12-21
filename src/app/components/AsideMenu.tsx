'use client'

import LinkItem from "./LinkItem";
import { useEffect, useState } from "react";
import { getUserCredentials, setBranchName } from "@/utils/appStorage";
import Spinner from "./shared/Spinner";
import { RequestStatus } from "../services";
import { getBranchById } from "../services/api/branches";
import { LuBadgePercent, LuFileSpreadsheet, LuLandmark, LuMenu, LuReceipt, LuShoppingBag, LuWalletCards } from "react-icons/lu";

export default function AsideMenu(): JSX.Element {
  const [branch, setBranch] = useState<string>('')
  const [branchId, setBranchId] = useState<number>()
  const [status, setStatus] = useState<RequestStatus>({ onError: false, onLoading: false, onSuccess: false })

  useEffect(() => {
    const creds = getUserCredentials()
    setStatus({ ...status, onLoading: true })
    if (creds) {
      setBranchId(creds.branchId)
      getBranchById(creds.branchId)
        .then((result) => {
          setBranch(result.name)
          setBranchName(result.name)
          setStatus({ ...status, onLoading: false })
        })
        .catch(() => {
          setStatus({ ...status, onError: true })
        })
    }
  }, [])

  return (
    <div className='flex flex-col items-center bg-mp-white h-screen border border-mp-green border-opacity-10 rounded w-1/12'>
      <LuMenu className="text-mp-green mt-10" />
      <p className='self-center mt-6 text-xs xl:text-sm text-mp-blue'>Sucursal:</p>
      <div className="self-center">
        {
          status.onLoading ? <Spinner /> : <p className='mt-2 text-xs xl:text-sm text-mp-green'>{branch}</p>
        }
      </div>
      <div className="h-2 rounded w-11/12 shadow bg-gradient-to-r from-mp-green to-mp-blue">
      </div>
      <>
        <LinkItem path="/seller-home" icon={<LuLandmark className="text-mp-green" />} name="Movimientos" />
        <LinkItem path="/operation" icon={<LuReceipt className="text-mp-green" />} name="Gastos" />
        <LinkItem path={`/withdrawals/${branchId}`} icon={<LuWalletCards className="text-mp-green" />} name="Depositos" />
        <LinkItem path={`/orders`} icon={<LuShoppingBag className="text-mp-green" />} name="Compras" />
        <LinkItem path={`/promotions`} icon={<LuBadgePercent className="text-mp-green" />} name="Promociones" />
        <LinkItem path={`/sales`} icon={<LuFileSpreadsheet className="text-mp-green" />} name="Ventas" />
      </>
    </div>
  )
}