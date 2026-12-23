import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import AdminLayout from "../layout";
import OrdersPage from "../page";
import CategoriesPage from "../categories/page";
import ProductsPage from "../products/page";
import OrderDetailPage from "../orders/[id]/page";
import { AuthContext } from "@/context/AuthContext";
import * as admin from "@/api/admin";
import { getCategories } from "@/api/categories";
import { getProducts } from "@/api/products";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useParams: () => ({ id: "1" }),
}));
vi.mock("@/api/admin", () => ({
  getAdminOrders: vi.fn(),
  getAdminOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
  saveCategory: vi.fn(),
  archiveCategory: vi.fn(),
  saveProduct: vi.fn(),
  archiveProduct: vi.fn(),
}));
vi.mock("@/api/categories", () => ({ getCategories: vi.fn() }));
vi.mock("@/api/products", () => ({ getProducts: vi.fn() }));

const category = {
  id: 1,
  title: "Pizzas",
  slug: "pizzas",
  description: "Fresh pizzas",
  image: "",
  color: "black",
  createdAt: "",
  updatedAt: "",
};
const product = {
  id: 1,
  title: "Margherita",
  desc: "",
  img: "",
  price: 10,
  categoryId: 1,
  isFeatured: false,
  options: [{ id: 1, title: "Large", additionalPrice: 4 }],
  createdAt: "",
  updatedAt: "",
};
const order: admin.AdminOrder = {
  id: 1,
  userId: 2,
  user: { id: 2, name: "Customer", email: "customer@example.com" },
  address: "123 Main St",
  phone: "1234567890",
  status: "PENDING",
  paymentMethod: "CASH",
  subtotal: 28,
  serviceCost: 1.4,
  deliveryCost: 0,
  total: 29.4,
  createdAt: "2026-12-01T12:00:00Z",
  updatedAt: "2026-12-01T12:00:00Z",
  items: [
    {
      id: 1,
      orderId: 1,
      productId: 1,
      quantity: 2,
      price: 14,
      sizeOption: "Large",
      product: { id: 1, title: "Margherita", img: null },
    },
  ],
};

function renderDashboard(
  children: ReactNode,
  role: string | null = "ADMIN",
  loading = false,
) {
  return render(
    <AuthContext.Provider
      value={{
        user: role
          ? { id: 1, name: "Admin", email: "admin@example.com", role }
          : null,
        loading,
        setUser: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <AdminLayout>{children}</AdminLayout>
    </AuthContext.Provider>,
  );
}
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("admin dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(admin.getAdminOrders).mockResolvedValue({
      data: [order],
      meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
    });
    vi.mocked(admin.getAdminOrder).mockResolvedValue(order);
    vi.mocked(admin.updateOrderStatus).mockResolvedValue({
      ...order,
      status: "DELIVERED",
    });
    vi.mocked(getCategories).mockResolvedValue([category]);
    vi.mocked(getProducts).mockResolvedValue({
      data: [product],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(admin.saveCategory).mockResolvedValue(category);
    vi.mocked(admin.archiveCategory).mockResolvedValue(category);
    vi.mocked(admin.saveProduct).mockResolvedValue(product);
    vi.mocked(admin.archiveProduct).mockResolvedValue(product);
  });

  it.each([
    ["USER", "Access denied"],
    [null, "Sign in required"],
  ])(
    "blocks %s users before mounting dashboard actions or loading data",
    (role, text) => {
      renderDashboard(
        <>
          <OrdersPage />
          <OrderDetailPage />
          <CategoriesPage />
          <ProductsPage />
        </>,
        role,
      );
      expect(screen.getByText(text!)).toBeDefined();
      expect(admin.getAdminOrders).not.toHaveBeenCalled();
      expect(admin.getAdminOrder).not.toHaveBeenCalled();
      expect(getCategories).not.toHaveBeenCalled();
      expect(getProducts).not.toHaveBeenCalled();
      expect(screen.queryByText("Save product")).toBeNull();
    },
  );

  it("waits for authentication before fetching admin data", () => {
    renderDashboard(<OrdersPage />, "ADMIN", true);
    expect(screen.getByText("Checking access…")).toBeDefined();
    expect(admin.getAdminOrders).not.toHaveBeenCalled();
  });

  it("shows orders, detail links, and pagination", async () => {
    renderDashboard(<OrdersPage />);
    expect(await screen.findByText("customer@example.com")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Order #1" }).getAttribute("href"),
    ).toBe("/admin/orders/1");
    expect(screen.getByText("Cash on Delivery (COD)")).toBeDefined();
    fireEvent.click(screen.getByText("Next"));
    await waitFor(() => expect(admin.getAdminOrders).toHaveBeenCalledWith(2));
  });

  it("shows order sizes, quantities, delivery details, and confirms COD delivery", async () => {
    renderDashboard(<OrderDetailPage />);
    await screen.findByText("Order #1");
    expect(screen.getByText(/123 Main St/)).toBeDefined();
    expect(screen.getByText(/2 × \$14.00 = \$28.00/)).toBeDefined();
    expect(screen.queryByText("Mark paid")).toBeNull();
    fireEvent.click(screen.getByText("Confirm delivery and cash collected"));
    await waitFor(() =>
      expect(admin.updateOrderStatus).toHaveBeenCalledWith(1, "DELIVERED"),
    );
  });

  it("can cancel a pending order", async () => {
    renderDashboard(<OrderDetailPage />);
    fireEvent.click(await screen.findByText("Cancel order"));
    await waitFor(() =>
      expect(admin.updateOrderStatus).toHaveBeenCalledWith(1, "CANCELLED"),
    );
  });

  it.each(["DELIVERED", "CANCELLED"] as const)(
    "has no further actions on %s orders",
    async (status) => {
      vi.mocked(admin.getAdminOrder).mockResolvedValue({ ...order, status });
      renderDashboard(<OrderDetailPage />);
      await screen.findByText("Order #1");
      expect(screen.queryByText("Cancel order")).toBeNull();
      expect(
        screen.queryByText("Confirm delivery and cash collected"),
      ).toBeNull();
    },
  );

  it("shows legacy payments and allows delivery of a paid order", async () => {
    vi.mocked(admin.getAdminOrder).mockResolvedValue({
      ...order,
      status: "PAID",
      paymentMethod: "CARD",
    });
    renderDashboard(<OrderDetailPage />);
    await screen.findByText("Order #1");
    expect(screen.getByText("Payment: Credit / Debit Card")).toBeDefined();
    fireEvent.click(screen.getByText("Confirm delivery"));
    await waitFor(() =>
      expect(admin.updateOrderStatus).toHaveBeenCalledWith(1, "DELIVERED"),
    );
  });

  it("displays API errors when a status change fails", async () => {
    vi.mocked(admin.updateOrderStatus).mockRejectedValue(
      new Error("Order changed. Refresh and try again."),
    );
    renderDashboard(<OrderDetailPage />);
    fireEvent.click(await screen.findByText("Cancel order"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Order changed. Refresh and try again.",
    );
  });

  it("creates a category", async () => {
    renderDashboard(<CategoriesPage />);
    fill("Category title", "Burgers");
    fill("Slug", "burgers");
    fill("Description", "Grilled");
    fireEvent.click(screen.getByText("Save category"));
    await waitFor(() =>
      expect(admin.saveCategory).toHaveBeenCalledWith(
        {
          title: "Burgers",
          slug: "burgers",
          description: "Grilled",
          image: "",
          color: "black",
        },
        undefined,
      ),
    );
  });

  it("edits a category using its original slug", async () => {
    renderDashboard(<CategoriesPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Pizzas" }));
    fill("Slug", "pizza-menu");
    fill("Category title", "Pizza menu");
    fireEvent.click(screen.getByText("Save category"));
    await waitFor(() =>
      expect(admin.saveCategory).toHaveBeenCalledWith(
        expect.objectContaining({ slug: "pizza-menu", title: "Pizza menu" }),
        "pizzas",
      ),
    );
  });

  it("requires confirmation before archiving a category and its products", async () => {
    renderDashboard(<CategoriesPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Archive Pizzas" }),
    );
    expect(admin.archiveCategory).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "all its products",
    );
    fireEvent.click(screen.getByText("Confirm archive"));
    await waitFor(() =>
      expect(admin.archiveCategory).toHaveBeenCalledWith("pizzas"),
    );
  });

  it("creates a product with separate size surcharges", async () => {
    renderDashboard(<ProductsPage />);
    await screen.findByRole("button", { name: "Edit Margherita" });
    fill("Product title", "New pizza");
    fill("Category", "1");
    fill("Base price ($)", "12.50");
    fireEvent.click(screen.getByText("Add size"));
    fill("Size 1 name", "Small");
    fill("Size 1 surcharge ($)", "0");
    fireEvent.click(screen.getByText("Add size"));
    fill("Size 2 name", "Large");
    fill("Size 2 surcharge ($)", "4.50");
    fireEvent.click(screen.getByText("Save product"));
    await waitFor(() =>
      expect(admin.saveProduct).toHaveBeenCalledWith(
        {
          title: "New pizza",
          categoryId: 1,
          price: 12.5,
          desc: "",
          img: "",
          isFeatured: false,
          options: [
            { title: "Small", additionalPrice: 0 },
            { title: "Large", additionalPrice: 4.5 },
          ],
        },
        undefined,
      ),
    );
  });

  it("edits product prices and removes sizes", async () => {
    renderDashboard(<ProductsPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit Margherita" }),
    );
    fill("Base price ($)", "15");
    fireEvent.click(screen.getByText("Remove size 1"));
    fireEvent.click(screen.getByText("Save product"));
    await waitFor(() =>
      expect(admin.saveProduct).toHaveBeenCalledWith(
        expect.objectContaining({ price: 15, options: [] }),
        1,
      ),
    );
  });

  it("rejects duplicate size names without submitting", async () => {
    renderDashboard(<ProductsPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit Margherita" }),
    );
    fireEvent.click(screen.getByText("Add size"));
    fill("Size 2 name", "large");
    fireEvent.click(screen.getByText("Save product"));
    expect(await screen.findByRole("alert")).toHaveTextContent("unique name");
    expect(admin.saveProduct).not.toHaveBeenCalled();
  });

  it("keeps unsaved values and displays the backend validation error", async () => {
    vi.mocked(admin.saveProduct).mockRejectedValue(
      new Error("Active category not found"),
    );
    renderDashboard(<ProductsPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit Margherita" }),
    );
    fill("Product title", "Unsaved title");
    fireEvent.click(screen.getByText("Save product"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Active category not found",
    );
    expect(screen.getByLabelText("Product title")).toHaveValue("Unsaved title");
  });

  it("archives a product after confirmation", async () => {
    renderDashboard(<ProductsPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Archive Margherita" }),
    );
    fireEvent.click(screen.getByText("Confirm archive"));
    await waitFor(() => expect(admin.archiveProduct).toHaveBeenCalledWith(1));
  });
});
