"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

export type NavItem = { href: string; label: string; section?: string };

export default function Sidebar({ items, userName, role }: { items: NavItem[]; userName: string; role: string }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/5 bg-brand-charcoal p-4 md:flex">
      <div className="mb-8 px-2">
        <p className="text-lg font-extrabold tracking-tight">
          AAYUSH<span className="text-brand-orange">.</span>
        </p>
        <p className="text-xs text-brand-grey">Fitness Centre · Admin</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map((item, i) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          const header = item.section && item.section !== items[i - 1]?.section ? item.section : null;
          return (
            <div key={item.href} className="contents">
            {header && <p className="mt-4 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-grey/70">{header}</p>}
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                active ? "bg-brand-orange text-brand-black" : "text-brand-grey hover:bg-white/5 hover:text-brand-white"
              }`}
            >
              {item.label}
            </Link>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/5 pt-4">
        <p className="truncate px-2 text-sm font-medium">{userName}</p>
        <p className="px-2 text-xs text-brand-grey">{role.replace(/_/g, " ")}</p>
        <Link href="/admin/account/password" className="mt-2 block px-2 text-xs text-brand-grey hover:text-brand-white">
          Change password
        </Link>
        <button onClick={() => signOut({ callbackUrl: "/login" })} className="btn-ghost mt-3 w-full">
          Sign out
        </button>
      </div>
    </aside>
  );
}
