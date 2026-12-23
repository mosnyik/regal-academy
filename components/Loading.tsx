import { Card, Logo } from "./ui";

/* Loading screens: grey shapes where the content will be, so a click answers
   at once. PageLoading fills the page area (loading.tsx files); ShellLoading
   is the first load, before we know who is signed in. */

function Bar({ className }: { className: string }) {
  return <div className={`rounded-md bg-surface ${className}`} />;
}

export function PageLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <Bar className="h-4 w-40" />
        <Bar className="mt-4 h-11 w-64 max-w-full" />
        <Bar className="mt-10 h-44 w-full rounded-xl" />
        <Card className="mt-8 divide-y divide-line">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-6 px-6 py-5">
              <div className="min-w-0 flex-1">
                <Bar className="h-4 w-1/2" />
                <Bar className="mt-3 h-3 w-1/3" />
              </div>
              <Bar className="h-7 w-20 shrink-0 rounded-full" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* The same frame as AppShell, so nothing jumps when the real one arrives. */
export function ShellLoading() {
  return (
    <div className="min-h-screen lg:flex">
      <header className="border-b border-line bg-white px-5 py-5 lg:hidden">
        <Logo className="w-[132px]" />
      </header>
      <aside className="hidden border-r border-line bg-white px-7 py-9 lg:block lg:h-screen lg:w-[244px] lg:shrink-0">
        <Logo className="w-[166px]" />
        <div aria-hidden="true" className="mt-10 flex animate-pulse flex-col gap-3 motion-reduce:animate-none">
          {[0, 1, 2, 3].map((item) => (
            <Bar key={item} className="h-10 w-full" />
          ))}
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 pt-8 pb-24 sm:px-8 lg:px-[72px] lg:py-14">
        <div className="mx-auto max-w-[1160px]">
          <PageLoading />
        </div>
      </main>
    </div>
  );
}
