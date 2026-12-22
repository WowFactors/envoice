"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFinance } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";

export default function LoginPage() {
  const { status, mode } = useFinance();
  const router = useRouter();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    if (status === "ready") router.replace("/");
  }, [status, router]);

  if (mode === "local")
    return (
      <Shell>
        <p className="text-sm text-slate-600">
          Envoice is running in <strong>local mode</strong> – no sign-in needed. Data is stored in this browser. Add Supabase keys to <code className="rounded bg-slate-100 px-1">.env.local</code> to enable accounts.
        </p>
        <Button asChild className="mt-5 w-full">
          <Link href="/">Open dashboard</Link>
        </Button>
      </Shell>
    );

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    setBusy(true);
    try {
      const { error } = await getSupabase()!.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setInfo("If an account exists for this email, a reset link is on its way. Check your inbox and spam folder.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (forgot)
    return (
      <Shell>
        <h2 className="text-base font-semibold text-slate-900">Reset your password</h2>
        <p className="mt-1 text-sm text-slate-500">Enter your account email and we&apos;ll send you a link to set a new password.</p>
        <form onSubmit={sendReset} className="mt-5 space-y-4" noValidate>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <FieldError>{error}</FieldError>
          {info && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">{info}</p>}
          <Button type="submit" className="w-full" loading={busy}>
            Send reset link
          </Button>
        </form>
        <button
          type="button"
          className="mt-4 w-full text-center text-sm text-slate-500 hover:text-slate-900"
          onClick={() => (setForgot(false), setError(""), setInfo(""))}
        >
          Back to sign in
        </button>
      </Shell>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    const sb = getSupabase()!;
    setBusy(true);
    try {
      if (tab === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { data: { name: name.trim(), business_name: business.trim() } },
        });
        if (error) throw error;
        if (!data.session) setInfo("Check your inbox to confirm your email, then sign in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Segmented
        className="mb-6 w-full [&>button]:flex-1"
        value={tab}
        onChange={(t) => (setTab(t), setError(""), setInfo(""))}
        options={[
          { value: "signin", label: "Sign in" },
          { value: "signup", label: "Create account" },
        ]}
      />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {tab === "signup" && (
          <>
            <div>
              <Label htmlFor="name">Your name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div>
              <Label htmlFor="biz">Business name</Label>
              <Input id="biz" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Shown on your reports" />
            </div>
          </>
        )}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {tab === "signin" && (
              <button
                type="button"
                className="mb-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                onClick={() => (setForgot(true), setError(""), setInfo(""))}
              >
                Forgot password?
              </button>
            )}
          </div>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={tab === "signin" ? "current-password" : "new-password"}
          />
        </div>
        <FieldError>{error}</FieldError>
        {info && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">{info}</p>}
        <Button type="submit" className="w-full" loading={busy || status === "loading"}>
          {tab === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Logo />
          <p className="text-sm text-slate-500">Simple income & expense tracking for your business</p>
        </div>
        <Card className="p-6">{children}</Card>
      </div>
    </div>
  );
}
