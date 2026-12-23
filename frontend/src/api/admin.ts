import { apiClient } from "./client";
import type { Order, OrderStatus } from "./orders";
import type { Category, Product } from "./types";
import type { PaginationMeta } from "./products";

export type AdminOrder = Order & {
  user: { id: number; name: string; email: string };
};

export type CategoryInput = {
  slug: string;
  title: string;
  description: string;
  image: string;
  color: string;
};

export type ProductInput = {
  title: string;
  desc: string;
  img: string;
  price: number;
  categoryId: number;
  isFeatured: boolean;
  options: { title: string; additionalPrice: number }[];
};

export function getAdminOrders(page = 1) {
  return apiClient<{ data: AdminOrder[]; meta: PaginationMeta }>(
    `/orders?page=${page}&limit=20`,
  );
}

export function getAdminOrder(id: number) {
  return apiClient<AdminOrder>(`/orders/${id}`);
}

export function updateOrderStatus(id: number, status: OrderStatus) {
  return apiClient<AdminOrder>(`/orders/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function saveCategory(data: CategoryInput, originalSlug?: string) {
  return apiClient<Category>(
    originalSlug
      ? `/categories/${encodeURIComponent(originalSlug)}`
      : "/categories",
    { method: originalSlug ? "PATCH" : "POST", body: JSON.stringify(data) },
  );
}

export function archiveCategory(slug: string) {
  return apiClient<Category>(`/categories/${encodeURIComponent(slug)}`, {
    method: "DELETE",
  });
}

export function saveProduct(data: ProductInput, id?: number) {
  return apiClient<Product>(id ? `/products/${id}` : "/products", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(data),
  });
}

export function archiveProduct(id: number) {
  return apiClient<Product>(`/products/${id}`, { method: "DELETE" });
}
