"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowLeftRight, BarChart3, CalendarDays, LayoutDashboard, LogOut, Menu, MinusCircle, Plus, PlusCircle, X,
} from "lucide-react";
import { useFinance } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TransactionForm } from "@/components/forms/transaction-form";
import { Segmented } from "@/components/ui/segmented";
import { Logo } from "./logo";
import { NAV, isActive } from "./nav";
import { Splash } from "./providers";

export function AppShell({ children }: { children: React.ReactNode }) {
  const f = useFinance();
  const router = useRouter();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (f.status === "signed_out") router.replace("/login");
  }, [f.status, router]);

  if (f.status === "loading" || f.status === "signed_out") return <Splash />;
  if (f.status === "error")
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <Logo />
        <p className="font-medium text-slate-900">We couldn&apos;t load your data.</p>
        <p className="max-w-md text-sm text-slate-500">{f.error}</p>
        <p className="max-w-md text-xs text-slate-400">If this is a new Supabase project, run supabase/schema.sql in the SQL editor first.</p>
        <Button onClick={() => f.reload()}>Try again</Button>
      </div>
    );

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <SidebarContent pathname={pathname} />
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <button className="absolute right-3 top-4 rounded-md p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => setDrawer(false)} aria-label="Close menu">
              <X className="size-5" />
            </button>
            <SidebarContent pathname={pathname} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <TopBar onMenu={() => setDrawer(true)} />
        <main className="print-full mx-auto max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">{children}</main>
      </div>

      <MobileNav pathname={pathname} />
      <QuickAdd />
      <EditorDialog />
    </div>
  );
}

function SidebarContent({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { mode, hasDemoData } = useFinance();
  return (
    <>
      <div className="flex h-16 items-center px-5">
        <Link href="/" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {NAV.map((item, i) => {
          const active = isActive(pathname, item.href);
          return (
            <div key={item.href}>
              {(i === 4 || i === 7) && <div className="mx-3 my-3 h-px bg-slate-100" />}
              <Link
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <item.icon
                  className={cn(
                    "size-[18px]",
                    item.href === "/income/new" ? "text-emerald-600" : item.href === "/expense/new" ? "text-rose-500" : active ? "text-slate-900" : "text-slate-400",
                  )}
                />
                {item.label}
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="m-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        {mode === "local" ? (
          <>
            <p className="font-medium text-slate-700">Local mode</p>
            <p className="mt-0.5">Data is saved in this browser. Connect Supabase to sync securely.</p>
          </>
        ) : (
          <>
            <p className="font-medium text-slate-700">Synced with Supabase</p>
            <p className="mt-0.5">Your data is private to your account.</p>
          </>
        )}
        {hasDemoData && (
          <Link href="/settings#demo" onClick={onNavigate} className="mt-2 inline-block font-medium text-blue-600 hover:underline">
            Showing sample data · Remove
          </Link>
        )}
      </div>
    </>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { today, year, setYear, profile, transactions, mode, signOut } = useFinance();
  const years = (() => {
    const ys = new Set<number>([today.getFullYear(), today.getFullYear() - 1]);
    for (const t of transactions) ys.add(Number(t.transaction_date.slice(0, 4)));
    return [...ys].sort((a, b) => b - a);
  })();
  const initials =
    (profile.name || profile.business_name || "U")
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <Link href="/" className="lg:hidden">
        <Logo compact />
      </Link>
      <div className="hidden min-w-0 lg:block">
        <p className="truncate text-sm font-semibold text-slate-900">{profile.business_name}</p>
        <p className="text-xs text-slate-500">{format(today, "EEEE")}, {format(today, "dd/MM/yyyy")}</p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-xs text-slate-500 sm:inline lg:hidden">{format(today, "dd/MM/yyyy")}</span>
        <label className="sr-only" htmlFor="year-select">
          Year
        </label>
        <Select id="year-select" value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-8 w-[104px] text-xs" title="Year shown in charts and statistics">
          {years.map((y) => (
            <option key={y} value={y}>
              Year {y}
            </option>
          ))}
        </Select>
        <Link
          href="/settings"
          title={profile.name || "Profile & settings"}
          className="flex size-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white hover:bg-slate-700"
        >
          {initials}
        </Link>
        {mode === "supabase" && (
          <Button variant="ghost" size="icon-sm" onClick={() => signOut()} title="Sign out" aria-label="Sign out" className="hidden sm:inline-flex">
            <LogOut />
          </Button>
        )}
      </div>
    </header>
  );
}

const MOBILE = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/transactions", label: "Activity", icon: ArrowLeftRight },
  null,
  { href: "/reports/monthly", label: "Reports", icon: CalendarDays },
  { href: "/statistics", label: "Stats", icon: BarChart3 },
] as const;

function MobileNav({ pathname }: { pathname: string }) {
  const { openEditor } = useFinance();
  const [menu, setMenu] = useState(false);
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-5">
        {MOBILE.map((item) =>
          item ? (
            <Link
              key={item.href}
              href={item.href}
              className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", isActive(pathname, item.href) ? "text-slate-900" : "text-slate-400")}
            >
              <item.icon className="size-5" />
              {item.label}
            </Link>
          ) : (
            <div key="add" className="relative flex justify-center">
              <button
                onClick={() => setMenu((m) => !m)}
                className="-mt-5 flex size-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg ring-4 ring-white"
                aria-label="Quick add"
              >
                <Plus className={cn("size-6 transition-transform", menu && "rotate-45")} />
              </button>
              {menu && (
                <QuickMenu
                  className="absolute bottom-16 left-1/2 -translate-x-1/2"
                  onPick={(type) => {
                    setMenu(false);
                    openEditor({ type });
                  }}
                />
              )}
            </div>
          ),
        )}
      </div>
    </nav>
  );
}

function QuickMenu({ onPick, className }: { onPick: (t: "income" | "expense") => void; className?: string }) {
  return (
    <div className={cn("w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl", className)}>
      <button onClick={() => onPick("income")} className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-emerald-50">
        <PlusCircle className="size-4 text-emerald-600" /> Add Income
      </button>
      <button onClick={() => onPick("expense")} className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-rose-50">
        <MinusCircle className="size-4 text-rose-500" /> Add Expense
      </button>
    </div>
  );
}

/** Floating Quick Add button (desktop / tablet). */
function QuickAdd() {
  const { openEditor } = useFinance();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <div className="no-print fixed bottom-6 right-6 z-30 hidden flex-col items-end gap-2 lg:flex">
      {open && (
        <QuickMenu
          onPick={(type) => {
            setOpen(false);
            openEditor({ type });
          }}
        />
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-slate-900 pl-4 pr-5 text-sm font-medium text-white shadow-lg transition-colors hover:bg-slate-800"
        aria-expanded={open}
      >
        <Plus className={cn("size-5 transition-transform", open && "rotate-45")} />
        Quick Add
      </button>
    </div>
  );
}

function EditorDialog() {
  const { editor, closeEditor, openEditor } = useFinance();
  const editing = Boolean(editor.transaction);
  return (
    <Dialog open={editor.open} onOpenChange={(o) => !o && closeEditor()}>
      <DialogContent
        title={editing ? "Edit transaction" : editor.preset?.recurring_id ? "Record scheduled payment" : editor.type === "income" ? "Add income" : "Add expense"}
        className="sm:max-w-xl"
      >
        {!editing && !editor.preset && (
          <Segmented
            className="mb-5 w-full [&>button]:flex-1"
            value={editor.type}
            onChange={(type) => openEditor({ type })}
            options={[
              { value: "income", label: "Income" },
              { value: "expense", label: "Expense" },
            ]}
          />
        )}
        {editor.open && (
          <TransactionForm
            key={`${editor.type}-${editor.transaction?.id ?? "new"}-${editor.preset?.recurring_date ?? ""}`}
            type={editor.type}
            transaction={editor.transaction}
            preset={editor.preset}
            onDone={closeEditor}
            onCancel={closeEditor}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
