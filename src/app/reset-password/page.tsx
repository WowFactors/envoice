"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";

type Phase = "checking" | "ready" | "invalid";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      Promise.resolve().then(() => setPhase("invalid"));
      return;
    }
    // The recovery link signs the user in via the URL; wait for that session.
    const { data: sub } = sb.auth.onAuthStateChange((evt, session) => {
      if (evt === "PASSWORD_RECOVERY" || session) setPhase("ready");
    });
    const linkError = /error_description=/.test(window.location.hash + window.location.search);
    const timer = setTimeout(async () => {
      const { data } = await sb.auth.getSession();
      setPhase(data.session && !linkError ? "ready" : "invalid");
    }, 1500);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      const { error } = await getSupabase()!.auth.updateUser({ password });
      if (error) throw error;
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Logo />
        </div>
        <Card className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Set a new password</h2>
          {phase === "checking" && <p className="mt-3 text-sm text-slate-500">Checking your reset link…</p>}
          {phase === "invalid" && (
            <>
              <p className="mt-3 text-sm text-slate-600">
                This reset link is invalid or has expired. Request a new one from the sign-in page.
              </p>
              <Button asChild className="mt-5 w-full">
                <Link href="/login">Back to sign in</Link>
              </Button>
            </>
          )}
          {phase === "ready" && (
            <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
              <div>
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label htmlFor="confirm">Confirm new password</Label>
                <Input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <FieldError>{error}</FieldError>
              <Button type="submit" className="w-full" loading={busy}>
                Save new password
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
