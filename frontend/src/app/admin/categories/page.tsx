"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { getCategories } from "@/api/categories";
import { archiveCategory, saveCategory, type CategoryInput } from "@/api/admin";
import type { Category } from "@/api/types";
import {
  buttonClass,
  secondaryClass,
  inputClass,
  Field,
  Notice,
  errorMessage,
  useAdminData,
} from "@/components/admin/ui";

const empty: CategoryInput = {
  title: "",
  slug: "",
  description: "",
  image: "",
  color: "black",
};

export default function AdminCategoriesPage() {
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAdminData(getCategories);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryInput>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [archiving, setArchiving] = useState<Category | null>(null);
  function edit(category: Category) {
    setEditing(category);
    setError("");
    setMessage("");
    setForm({
      title: category.title,
      slug: category.slug,
      description: category.description ?? "",
      image: category.image ?? "",
      color: category.color,
    });
  }
  function reset() {
    setEditing(null);
    setForm(empty);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await saveCategory(
        { ...form, title: form.title.trim(), slug: form.slug.trim() },
        editing?.slug,
      );
      reset();
      reload();
      setMessage("Category saved.");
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
      await archiveCategory(archiving.slug);
      if (editing?.id === archiving.id) reset();
      setArchiving(null);
      reload();
      setMessage("Category and its products archived.");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold">Categories</h2>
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
          aria-label="Archive category"
        >
          <p>
            Archive “{archiving.title}” and all its products? They will leave
            the menu. Existing orders stay available.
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
              Keep category
            </button>
          </div>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {loading && <p role="status">Loading categories…</p>}
          {loadError && (
            <button className={secondaryClass} onClick={reload}>
              Retry
            </button>
          )}
          {data?.length === 0 && (
            <p>No active categories. Create your first category.</p>
          )}
          {data?.map((category) => (
            <article
              key={category.id}
              className="rounded-lg border bg-white p-4"
            >
              <h3 className="text-lg font-bold">{category.title}</h3>
              <p className="text-sm text-gray-500">/{category.slug}</p>
              <p className="my-2">{category.description}</p>
              <div className="flex gap-3">
                <button
                  className={secondaryClass}
                  disabled={busy}
                  onClick={() => edit(category)}
                  aria-label={`Edit ${category.title}`}
                >
                  Edit
                </button>
                <button
                  className={secondaryClass}
                  disabled={busy}
                  onClick={() => setArchiving(category)}
                  aria-label={`Archive ${category.title}`}
                >
                  Archive
                </button>
              </div>
            </article>
          ))}
        </div>
        <form
          onSubmit={submit}
          className="h-fit space-y-4 rounded-lg border bg-white p-5"
        >
          <h3 className="text-xl font-bold">
            {editing ? `Edit category: ${editing.title}` : "New category"}
          </h3>
          <fieldset disabled={busy} className="space-y-4">
            <Field
              label="Category title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Field
              label="Slug"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Lowercase letters, numbers, and single hyphens"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
            <label className="grid gap-1 text-sm font-medium">
              Description
              <textarea
                className={inputClass}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
            <Field
              label="Category image path or URL"
              value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
            />
            <label className="grid gap-1 text-sm font-medium">
              Text color
              <select
                className={inputClass}
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              >
                <option value="black">Black</option>
                <option value="white">White</option>
              </select>
            </label>
            <div className="flex gap-3">
              <button className={buttonClass} type="submit">
                {busy ? "Saving…" : "Save category"}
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
