"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { getCategories } from "@/api/categories";
import { getProducts } from "@/api/products";
import { archiveProduct, saveProduct, type ProductInput } from "@/api/admin";
import type { Product } from "@/api/types";
import {
  buttonClass,
  secondaryClass,
  inputClass,
  Field,
  Notice,
  Pagination,
  errorMessage,
  useAdminData,
} from "@/components/admin/ui";

type ProductForm = Omit<ProductInput, "price" | "categoryId" | "options"> & {
  price: string;
  categoryId: string;
  options: { title: string; additionalPrice: string }[];
};
const empty: ProductForm = {
  title: "",
  desc: "",
  img: "",
  price: "",
  categoryId: "",
  isFeatured: false,
  options: [],
};

export default function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    () => Promise.all([getProducts({ page, limit: 20 }), getCategories()]),
    [page],
  );
  const { data, error: loadError, loading, reload } = useAdminData(loader);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [archiving, setArchiving] = useState<Product | null>(null);
  const products = data?.[0];
  const categories = data?.[1] ?? [];
  function reset() {
    setEditing(null);
    setForm(empty);
  }
  function edit(product: Product) {
    setEditing(product);
    setError("");
    setMessage("");
    setForm({
      title: product.title,
      desc: product.desc ?? "",
      img: product.img ?? "",
      price: String(product.price),
      categoryId: String(product.categoryId),
      isFeatured: product.isFeatured,
      options: product.options.map((option) => ({
        title: option.title,
        additionalPrice: String(option.additionalPrice),
      })),
    });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const options = form.options.map((option) => ({
      title: option.title.trim(),
      additionalPrice: Number(option.additionalPrice),
    }));
    if (
      new Set(options.map((option) => option.title.toLowerCase())).size !==
      options.length
    ) {
      setError("Each size must have a unique name.");
      return;
    }
    setBusy(true);
    try {
      await saveProduct(
        {
          ...form,
          title: form.title.trim(),
          price: Number(form.price),
          categoryId: Number(form.categoryId),
          options,
        },
        editing?.id,
      );
      reset();
      reload();
      setMessage("Product saved.");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!archiving) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await archiveProduct(archiving.id);
      if (editing?.id === archiving.id) reset();
      setArchiving(null);
      if (products?.data.length === 1 && page > 1) setPage(page - 1);
      else reload();
      setMessage("Product archived.");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold">Products</h2>
      {(error || loadError) && <Notice>{error || loadError}</Notice>}
      {message && (
        <p role="status" className="my-3 text-green-800">
          {message}
        </p>
      )}
      {archiving && (
        <div
          className="my-4 rounded-md border border-red-300 bg-white p-4"
          role="alertdialog"
          aria-label="Archive product"
        >
          <p>
            Archive “{archiving.title}”? It will leave the menu. Existing orders
            stay available.
          </p>
          <div className="mt-3 flex gap-3">
            <button className={buttonClass} disabled={busy} onClick={archive}>
              Confirm archive
            </button>
            <button
              className={secondaryClass}
              disabled={busy}
              onClick={() => setArchiving(null)}
            >
              Keep product
            </button>
          </div>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          {loading && <p role="status">Loading products…</p>}
          {loadError && (
            <button className={secondaryClass} onClick={reload}>
              Retry
            </button>
          )}
          {products?.data.length === 0 && <p>No active products.</p>}
          <div className="space-y-3">
            {products?.data.map((product) => (
              <article
                key={product.id}
                className="rounded-lg border bg-white p-4"
              >
                <h3 className="text-lg font-bold">{product.title}</h3>
                <p>
                  {categories.find(
                    (category) => category.id === product.categoryId,
                  )?.title ?? "Category unavailable"}{" "}
                  · ${Number(product.price).toFixed(2)} base price
                </p>
                <ul className="my-2 text-sm text-gray-600">
                  {product.options.map((option) => (
                    <li key={option.id}>
                      {option.title}: +$
                      {Number(option.additionalPrice).toFixed(2)}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-3">
                  <button
                    className={secondaryClass}
                    disabled={busy}
                    onClick={() => edit(product)}
                    aria-label={`Edit ${product.title}`}
                  >
                    Edit
                  </button>
                  <button
                    className={secondaryClass}
                    disabled={busy}
                    onClick={() => setArchiving(product)}
                    aria-label={`Archive ${product.title}`}
                  >
                    Archive
                  </button>
                </div>
              </article>
            ))}
          </div>
          {products && (
            <Pagination
              page={page}
              totalPages={products.meta.totalPages}
              onChange={setPage}
            />
          )}
        </div>
        <form
          onSubmit={submit}
          className="h-fit space-y-4 rounded-lg border bg-white p-5"
        >
          <h3 className="text-xl font-bold">
            {editing ? `Edit product: ${editing.title}` : "New product"}
          </h3>
          {data && categories.length === 0 && (
            <p>Create a category before adding products.</p>
          )}
          <fieldset
            disabled={busy || loading || categories.length === 0}
            className="space-y-4"
          >
            <Field
              label="Product title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <label className="grid gap-1 text-sm font-medium">
              Category
              <select
                className={inputClass}
                required
                value={form.categoryId}
                onChange={(e) =>
                  setForm({ ...form, categoryId: e.target.value })
                }
              >
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="Base price ($)"
              required
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <label className="grid gap-1 text-sm font-medium">
              Product description
              <textarea
                className={inputClass}
                value={form.desc}
                onChange={(e) => setForm({ ...form, desc: e.target.value })}
              />
            </label>
            <Field
              label="Product image path or URL"
              value={form.img}
              onChange={(e) => setForm({ ...form, img: e.target.value })}
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({ ...form, isFeatured: e.target.checked })
                }
              />
              Featured product
            </label>
            <fieldset className="space-y-3 rounded-md border p-3">
              <legend className="px-1 font-bold">Sizes and surcharges</legend>
              <p className="text-sm text-gray-600">
                Each surcharge is added to the base price. Leave this empty for
                a product without sizes.
              </p>
              {form.options.map((option, index) => (
                <div
                  key={index}
                  className="grid grid-cols-2 gap-2 border-b pb-3"
                >
                  <Field
                    label={`Size ${index + 1} name`}
                    required
                    value={option.title}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        options: form.options.map((value, i) =>
                          i === index
                            ? { ...value, title: e.target.value }
                            : value,
                        ),
                      })
                    }
                  />
                  <Field
                    label={`Size ${index + 1} surcharge ($)`}
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={option.additionalPrice}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        options: form.options.map((value, i) =>
                          i === index
                            ? { ...value, additionalPrice: e.target.value }
                            : value,
                        ),
                      })
                    }
                  />
                  <button
                    className={`${secondaryClass} col-span-2`}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        options: form.options.filter((_, i) => i !== index),
                      })
                    }
                  >
                    Remove size {index + 1}
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={secondaryClass}
                onClick={() =>
                  setForm({
                    ...form,
                    options: [
                      ...form.options,
                      { title: "", additionalPrice: "0" },
                    ],
                  })
                }
              >
                Add size
              </button>
            </fieldset>
            <div className="flex gap-3">
              <button className={buttonClass} type="submit">
                {busy ? "Saving…" : "Save product"}
              </button>
              {editing && (
                <button
                  className={secondaryClass}
                  type="button"
                  onClick={reset}
                >
                  Cancel editing
                </button>
              )}
            </div>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
