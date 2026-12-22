"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { LlmStatus } from "@/components/llm-status";

const SearchContext = createContext("");
export const useSearch = () => useContext(SearchContext);

// [label, href (empty: page not built yet), icon path]
const NAV = [
  ["Dashboard", "/", "M3 11l9-8 9 8v10h-6v-6H9v6H3z"],
  ["My Projects", "/#projects", "M3 6h6l2 2h10v11H3z"],
  ["New Video", "/projects/new", "M12 5v14M5 12h14"],
  ["Batches", "/batches", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ["Characters", "", "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-7 15-7 16 0"],
  ["Voice Library", "", "M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3"],
  ["Assets", "", "M4 5h16v14H4zM4 15l5-5 6 7"],
  ["Settings", "", "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v4M12 18v4M2 12h4M18 12h4"],
];

export function AppShell({ children, status }: { children: ReactNode; status: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const section = path === "/projects/new" ? path : path.startsWith("/projects/") ? "/#projects" : path.startsWith("/batches") ? "/batches" : path;
  return (
    <SearchContext.Provider value={query}>
      <div className="lg:flex">
        <aside className="border-neutral-200 bg-neutral-50 p-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-r">
          <Link href="/" className="mb-4 flex items-center gap-3 lg:mb-8">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand to-[#8257f5] text-white">▶</span>
            <span><b className="block text-xl">Animato</b><span className="text-xs text-neutral-600">2D Animation Studio</span></span>
          </Link>
          <nav className="flex gap-2 overflow-x-auto lg:flex-col">
            {NAV.map(([label, href, icon]) => {
              const active = href === section;
              const cls = `flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${active ? "bg-black text-white shadow-lg" : href ? "hover:bg-neutral-100" : "text-neutral-400"}`;
              const body = (
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
                  {label}
                </>
              );
              return href ? (
                <Link key={label} href={href} className={cls} aria-current={active ? "page" : undefined}>{body}</Link>
              ) : (
                <span key={label} className={cls} aria-disabled="true" title="Coming soon">{body}</span>
              );
            })}
          </nav>
          <div className="mt-8 hidden rounded-2xl bg-gradient-to-b from-neutral-100 to-[#e4ddff] p-4 lg:block">
            <p className="text-2xl">👑</p>
            <p className="font-semibold">Pro Plan</p>
            <p className="text-sm text-neutral-600">More features are coming soon.</p>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <input aria-label="Search projects" placeholder="Search projects..." value={query}
              onChange={(e) => { setQuery(e.target.value); if (path !== "/") router.push("/"); }}
              className="card w-full max-w-md px-4 py-2.5 text-sm" />
            <div className="flex items-center gap-4">
              <LlmStatus />
              <img src="/art/avatar.jpg" alt="" className="h-10 w-10 rounded-full" />
              <span className="text-sm font-medium">Miftahul Islam</span>
            </div>
          </header>
          {status}
          <main className={`mx-auto p-5 ${path === "/" ? "max-w-[1440px]" : "max-w-5xl"}`}>
            {path === "/" ? children : <div className="card p-6">{children}</div>}
          </main>
        </div>
      </div>
    </SearchContext.Provider>
  );
}
