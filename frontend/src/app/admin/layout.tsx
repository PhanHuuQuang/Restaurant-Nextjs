"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  if (loading)
    return (
      <p role="status" className="p-8">
        Checking access…
      </p>
    );
  if (!user)
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Sign in required</h1>
        <Link className="text-red-600 underline" href="/login">
          Sign in to continue
        </Link>
      </div>
    );
  if (user.role !== "ADMIN")
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Access denied</h1>
        <p>This dashboard is available to administrators.</p>
      </div>
    );

  return (
    <div className="min-h-[70vh] bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <header className="mb-6 border-b border-gray-200 pb-4">
          <p className="text-sm text-red-600">Restaurant administration</p>
          <h1 className="text-3xl font-bold">Admin dashboard</h1>
          <nav
            aria-label="Admin navigation"
            className="mt-4 flex flex-wrap gap-3"
          >
            {[
              ["/admin", "Orders"],
              ["/admin/categories", "Categories"],
              ["/admin/products", "Products"],
            ].map(([href, label]) => {
              const active =
                href === "/admin"
                  ? pathname === href || pathname.startsWith("/admin/orders/")
                  : pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-4 py-2 ${active ? "bg-red-600 text-white" : "bg-white text-red-700 border border-red-200"}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}
