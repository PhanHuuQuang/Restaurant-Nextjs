import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../client";
import {
  archiveCategory,
  archiveProduct,
  getAdminOrder,
  getAdminOrders,
  saveCategory,
  saveProduct,
  updateOrderStatus,
} from "../admin";

vi.mock("../client", () => ({ apiClient: vi.fn() }));
describe("admin API", () => {
  beforeEach(() => vi.clearAllMocks());
  it("loads paginated orders and details", () => {
    getAdminOrders(2);
    getAdminOrder(8);
    expect(apiClient).toHaveBeenCalledWith("/orders?page=2&limit=20");
    expect(apiClient).toHaveBeenCalledWith("/orders/8");
  });
  it("uses the protected status endpoint", () => {
    updateOrderStatus(8, "DELIVERED");
    expect(apiClient).toHaveBeenCalledWith("/orders/8/status", {
      method: "PATCH",
      body: JSON.stringify({ status: "DELIVERED" }),
    });
  });
  it("uses create, update, and archive category endpoints", () => {
    const data = {
      title: "Pizzas",
      slug: "pizza",
      description: "",
      image: "",
      color: "black",
    };
    saveCategory(data);
    saveCategory(data, "old slug");
    archiveCategory("old slug");
    expect(apiClient).toHaveBeenCalledWith("/categories", {
      method: "POST",
      body: JSON.stringify(data),
    });
    expect(apiClient).toHaveBeenCalledWith("/categories/old%20slug", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    expect(apiClient).toHaveBeenCalledWith("/categories/old%20slug", {
      method: "DELETE",
    });
  });
  it("uses create, update, and archive product endpoints with sizes", () => {
    const data = {
      title: "Pizza",
      desc: "",
      img: "",
      price: 10,
      categoryId: 1,
      isFeatured: false,
      options: [{ title: "Large", additionalPrice: 4 }],
    };
    saveProduct(data);
    saveProduct(data, 1);
    archiveProduct(1);
    expect(apiClient).toHaveBeenCalledWith("/products", {
      method: "POST",
      body: JSON.stringify(data),
    });
    expect(apiClient).toHaveBeenCalledWith("/products/1", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    expect(apiClient).toHaveBeenCalledWith("/products/1", { method: "DELETE" });
  });
});
