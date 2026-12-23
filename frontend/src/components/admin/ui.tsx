"use client";

import { useCallback, useEffect, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";

export const buttonClass =
  "rounded-md bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed";
export const secondaryClass =
  "rounded-md border border-red-300 px-4 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50";
export const inputClass =
  "w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:outline-red-500";

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <input {...props} className={inputClass} />
    </label>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800"
    >
      {children}
    </p>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function useAdminData<T>(loader: () => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    loader: () => Promise<T>;
    revision: number;
    data: T | null;
    error: string;
  } | null>(null);
  useEffect(() => {
    let active = true;
    loader().then(
      (data) => {
        if (active) setResult({ loader, revision, data, error: "" });
      },
      (error: unknown) => {
        if (active)
          setResult({
            loader,
            revision,
            data: null,
            error: errorMessage(error),
          });
      },
    );
    return () => {
      active = false;
    };
  }, [loader, revision]);
  const current = result?.loader === loader && result.revision === revision;
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  return {
    data: current ? result.data : null,
    error: current ? result.error : "",
    loading: !current,
    reload,
  };
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Pagination" className="flex items-center gap-3 py-4">
      <button
        className={secondaryClass}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} of {Math.max(1, totalPages)}
      </span>
      <button
        className={secondaryClass}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
