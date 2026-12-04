"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icons } from "./Icons";
import { Avatar, Logo } from "./ui";

export type NavItem = { href: string; label: string; icon: keyof typeof Icons };

type Props = {
  nav: NavItem[];
  user: { name: string; detail: string };
  /* Small label under the logo, e.g. "Staff". */
  area?: string;
  children: ReactNode;
};

/* Sidebar layout shared by the student and staff areas. On small screens the
   sidebar becomes a top bar with a scrolling row of links. */
export function AppShell({ nav, user, area, children }: Props) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0 lg:px-7 lg:py-9">
        <div className="flex items-center justify-between px-5 pt-5 lg:block lg:p-0">
          <Link href={nav[0]?.href ?? "/"} aria-label="Regal Cyber Academy — home">
            <Logo className="w-[150px] lg:w-[166px]" />
          </Link>
          {area && <p className="text-sm font-medium text-teal-deep lg:mt-3">{area}</p>}
        </div>

        <nav aria-label="Main" className="mt-3 overflow-x-auto px-3 pb-3 lg:mt-10 lg:overflow-visible lg:p-0">
          <ul className="flex gap-1 lg:flex-col">
            {nav.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      "flex items-center gap-3 rounded-lg px-4 py-2.5 whitespace-nowrap transition-colors lg:py-3 " +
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

        <div className="mt-auto hidden items-center gap-3 border-t border-line pt-6 lg:flex">
          <Avatar name={user.name} />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.detail}</p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 lg:px-[72px] lg:py-14">
        <div className="mx-auto max-w-[1160px]">{children}</div>
      </main>
    </div>
  );
}
