"use client";

import { useCallback, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getAdminOrder, updateOrderStatus } from "@/api/admin";
import type { OrderStatus } from "@/api/orders";
import { getStatusLabel } from "@/app/orders/constant";
import { getPaymentMethodLabel } from "@/lib/payment";
import {
  buttonClass,
  secondaryClass,
  Notice,
  errorMessage,
  useAdminData,
} from "@/components/admin/ui";

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const loader = useCallback(() => getAdminOrder(Number(id)), [id]);
  const {
    data: order,
    error: loadError,
    loading,
    reload,
  } = useAdminData(loader);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function transition(status: OrderStatus) {
    if (!order) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateOrderStatus(order.id, status);
      reload();
      setMessage(`Order updated to ${getStatusLabel(status)}.`);
    } catch (error) {
      setError(errorMessage(error));
      reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <Link className="text-red-700 underline" href="/admin">
        Back to orders
      </Link>
      {(error || loadError) && <Notice>{error || loadError}</Notice>}
      {message && (
        <p role="status" className="my-3 text-green-800">
          {message}
        </p>
      )}
      {loading && <p role="status">Loading order…</p>}
      {loadError && (
        <button className={secondaryClass} onClick={reload}>
          Retry
        </button>
      )}
      {order && (
        <>
          <div className="my-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Order #{order.id}</h2>
            <span className="rounded-full bg-red-100 px-4 py-2 font-bold">
              {getStatusLabel(order.status)}
            </span>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4 rounded-lg border bg-white p-5">
              <h3 className="text-xl font-bold">Customer and delivery</h3>
              <p>
                {order.user.name}
                <br />
                {order.user.email}
              </p>
              <p>
                {order.address}
                <br />
                {order.phone}
              </p>
              <p>Placed: {new Date(order.createdAt).toLocaleString()}</p>
              <p>Payment: {getPaymentMethodLabel(order.paymentMethod)}</p>
            </div>
            <div className="rounded-lg border bg-white p-5">
              <h3 className="mb-3 text-xl font-bold">Items and totals</h3>
              <ul className="divide-y">
                {order.items.map((item) => (
                  <li key={item.id} className="py-2">
                    <span className="font-bold">{item.product.title}</span>
                    {item.sizeOption && ` · ${item.sizeOption}`}
                    <br />
                    {item.quantity} × ${Number(item.price).toFixed(2)} = $
                    {(Number(item.price) * item.quantity).toFixed(2)}
                  </li>
                ))}
              </ul>
              <dl className="mt-4 grid grid-cols-2 gap-2 border-t pt-3">
                <dt>Subtotal</dt>
                <dd className="text-right">
                  ${Number(order.subtotal).toFixed(2)}
                </dd>
                <dt>Service</dt>
                <dd className="text-right">
                  ${Number(order.serviceCost).toFixed(2)}
                </dd>
                <dt>Delivery</dt>
                <dd className="text-right">
                  ${Number(order.deliveryCost).toFixed(2)}
                </dd>
                <dt className="font-bold">Total</dt>
                <dd className="text-right font-bold">
                  ${Number(order.total).toFixed(2)}
                </dd>
              </dl>
            </div>
          </div>
          <div className="mt-6 space-y-3 rounded-lg border bg-white p-5">
            <h3 className="text-xl font-bold">Order actions</h3>
            {order.status === "PENDING" && (
              <p>
                For cash on delivery, mark the order delivered only after the
                customer receives it and cash has been collected.
              </p>
            )}
            {order.status === "PAID" && (
              <p>
                This legacy order is already marked paid. Confirm delivery or
                cancel it.
              </p>
            )}
            {order.status === "PENDING" || order.status === "PAID" ? (
              <div className="flex flex-wrap gap-3">
                <button
                  className={buttonClass}
                  disabled={busy}
                  onClick={() => transition("DELIVERED")}
                >
                  {order.paymentMethod === "CASH" && order.status === "PENDING"
                    ? "Confirm delivery and cash collected"
                    : "Confirm delivery"}
                </button>
                <button
                  className={secondaryClass}
                  disabled={busy}
                  onClick={() => transition("CANCELLED")}
                >
                  Cancel order
                </button>
              </div>
            ) : (
              <p>
                This order is complete. No further status changes are available.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
