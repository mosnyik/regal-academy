"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icons } from "./Icons";
import { Avatar, Logo } from "./ui";
import { signOut } from "@/app/actions/auth";

/* shortLabel, if given, is used in the phone tab bar where space is tight. */
export type NavItem = { href: string; label: string; shortLabel?: string; icon: keyof typeof Icons };

type Props = {
  nav: NavItem[];
  user: { name: string; detail: string };
  /* Small label under the logo, e.g. "Staff". */
  area?: string;
  children: ReactNode;
};

/* Sidebar layout shared by the student and staff areas. Below the lg
   breakpoint the sidebar becomes a slim top bar (logo and avatar) and the
   links move to a tab bar fixed to the bottom of the screen, so every page
   stays one tap away. */
export function AppShell({ nav, user, area, children }: Props) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen lg:flex">
      {/* Small screens: top bar */}
      <header className="flex items-center justify-between gap-4 border-b border-line bg-white px-5 py-4 lg:hidden">
        <Link href={nav[0]?.href ?? "/"} aria-label="Regal Cyber Academy — home">
          <Logo className="w-[132px]" />
        </Link>
        <div className="flex items-center gap-3">
          {area && <p className="text-sm font-medium text-teal-deep">{area}</p>}
          <span title={`${user.name} · ${user.detail}`}>
            <Avatar name={user.name} />
          </span>
          <form action={signOut}>
            <button type="submit" className="text-sm font-medium text-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {/* Large screens: sidebar */}
      <aside className="hidden border-r border-line bg-white px-7 py-9 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[244px] lg:shrink-0 lg:flex-col">
        <Link href={nav[0]?.href ?? "/"} aria-label="Regal Cyber Academy — home">
          <Logo className="w-[166px]" />
        </Link>
        {area && <p className="mt-3 text-sm font-medium text-teal-deep">{area}</p>}

        <nav aria-label="Main" className="mt-10">
          <ul className="flex flex-col gap-1">
            {nav.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      "flex items-center gap-3 rounded-lg px-4 py-3 whitespace-nowrap transition-colors " +
                      (active ? "bg-surface text-ink" : "text-muted hover:bg-surface/60 hover:text-ink")
                    }
                  >
                    {Icons[item.icon]}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto flex items-center gap-3 border-t border-line pt-6">
          <Avatar name={user.name} />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.detail}</p>
            <form action={signOut} className="mt-1.5">
              <button type="submit" className="text-sm font-medium text-teal-deep hover:text-teal">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-[72px] lg:py-14">
        <div className="mx-auto max-w-[1160px]">{children}</div>
      </main>

      {/* Small screens: bottom tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    "flex flex-col items-center gap-1 px-0.5 pt-2.5 pb-2 text-[0.65rem] leading-tight tracking-[-0.01em] transition-colors " +
                    (active ? "text-teal-deep" : "text-muted hover:text-ink")
                  }
                >
                  <span
                    className={
                      "inline-flex h-7 w-12 items-center justify-center rounded-full " + (active ? "bg-teal-soft" : "")
                    }
                  >
                    {Icons[item.icon]}
                  </span>
                  <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
