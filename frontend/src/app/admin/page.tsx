"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { getAdminOrders } from "@/api/admin";
import { getPaymentMethodLabel } from "@/lib/payment";
import { getStatusLabel } from "@/app/orders/constant";
import {
  Notice,
  Pagination,
  secondaryClass,
  useAdminData,
} from "@/components/admin/ui";

export default function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(() => getAdminOrders(page), [page]);
  const { data, error, loading, reload } = useAdminData(loader);
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-2xl font-bold">Orders</h2>
        <button className={secondaryClass} onClick={reload} disabled={loading}>
          Refresh orders
        </button>
      </div>
      {error && <Notice>{error}</Notice>}
      {loading && <p role="status">Loading orders…</p>}
      {data?.data.length === 0 && <p>No orders yet.</p>}
      {data && (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {data.meta.total} orders · newest first
          </p>
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-red-50">
                <tr>
                  {[
                    "Order",
                    "Customer",
                    "Placed",
                    "Total",
                    "Payment",
                    "Status",
                  ].map((label) => (
                    <th className="p-3" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.data.map((order) => (
                  <tr key={order.id} className="border-t">
                    <td className="p-3">
                      <Link
                        className="font-bold text-red-700 underline"
                        href={`/admin/orders/${order.id}`}
                      >
                        Order #{order.id}
                      </Link>
                    </td>
                    <td className="p-3">
                      {order.user.name}
                      <br />
                      <span className="text-gray-500">{order.user.email}</span>
                    </td>
                    <td className="p-3">
                      {new Date(order.createdAt).toLocaleString()}
                    </td>
                    <td className="p-3">${Number(order.total).toFixed(2)}</td>
                    <td className="p-3">
                      {getPaymentMethodLabel(order.paymentMethod)}
                    </td>
                    <td className="p-3">{getStatusLabel(order.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            onChange={setPage}
          />
        </>
      )}
    </section>
  );
}
