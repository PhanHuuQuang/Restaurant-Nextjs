"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import CartIcon from "./CartIcon";
import { useAuth } from "@/context/AuthContext";

const links = [
  { id: 1, title: "Homepage", url: "/" },
  { id: 2, title: "Menu", url: "/menu" },
  { id: 3, title: "Working Hours", url: "/" },
  { id: 4, title: "Contacts", url: "/" },
];

const Menu = () => {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div>
      {!open ? (
        <Image
          className="cursor-pointer w-5 h-5"
          src="/open.png"
          alt="Open Menu"
          width={20}
          height={20}
          onClick={() => setOpen(true)}
        />
      ) : (
        <Image
          className="cursor-pointer w-5 h-5"
          src="/close.png"
          alt="Close Menu"
          width={20}
          height={20}
          onClick={() => setOpen(false)}
        />
      )}
      {open && (
        <div className="bg-red-500 text-white absolute left-0 top-24 w-full h-[calc(100vh-6rem)] flex flex-col gap-8 items-center justify-center text-3xl z-10">
          {links.map((item) => (
            <Link href={item.url} key={item.id} onClick={() => setOpen(false)}>
              {item.title}
            </Link>
          ))}
          {!user ? (
            <Link href="/login" onClick={() => setOpen(false)}>
              Login
            </Link>
          ) : (
            <>
              <Link href="/orders" onClick={() => setOpen(false)}>
                Orders
              </Link>
              {user.role === "ADMIN" && <Link href="/admin" onClick={() => setOpen(false)}>Admin dashboard</Link>}
              <button
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
              >
                Logout
              </button>
            </>
          )}
          <CartIcon onClick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
};

export default Menu;
