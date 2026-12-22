"use client";

import { useSyncExternalStore } from "react";
import { Toaster } from "sonner";
import { FinanceProvider } from "@/lib/store";
import { Logo } from "./logo";

const subscribe = () => () => {};

/**
 * The app is fully client-rendered: financial data lives in Supabase/the browser
 * and every figure depends on "today", so nothing is prerendered past this point.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (!mounted) return <Splash />;
  return (
    <FinanceProvider>
      {children}
      <Toaster position="top-right" richColors closeButton />
    </FinanceProvider>
  );
}

export function Splash({ label = "Loading your books…" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <Logo />
      <div className="h-1 w-40 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full w-1/3 animate-[slide_1.1s_ease-in-out_infinite] rounded-full bg-slate-900" />
      </div>
      <p className="text-sm text-slate-500">{label}</p>
      <style>{`@keyframes slide{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
    </div>
  );
}
