import type { OrderStatus } from "@/api/orders";

export const statusLabels: Record<OrderStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const getStatusLabel = (status: OrderStatus | string): string =>
  statusLabels[status as OrderStatus] ?? status;
