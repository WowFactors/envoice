"use client";

import { useState } from "react";
import { Database, Download, LogOut, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import { exportTransactionsCSV } from "@/lib/export";
import { toISODate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function SettingsPage() {
  const f = useFinance();
  const [name, setName] = useState(f.profile.name);
  const [business, setBusiness] = useState(f.profile.business_name);
  const [saving, setSaving] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [confirm, setConfirm] = useState<"demo" | "reset" | null>(null);
  const demoCount = f.transactions.filter((t) => t.is_demo).length;
  const dirty = name !== f.profile.name || business !== f.profile.business_name;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Profile, data and account" />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Business profile</CardTitle>
            <CardDescription>The business name appears on exported and printed reports.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!business.trim()) return toast.error("Business name can't be empty");
              setSaving(true);
              try {
                await f.updateProfile({ name: name.trim(), business_name: business.trim() });
                toast.success("Profile saved");
              } catch (err) {
                toast.error(String(err));
              } finally {
                setSaving(false);
              }
            }}
          >
            <div>
              <Label htmlFor="s-name">Your name</Label>
              <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </div>
            <div>
              <Label htmlFor="s-biz">Business name</Label>
              <Input id="s-biz" value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={120} />
            </div>
            <div className="sm:col-span-2">
              <Label>Email</Label>
              <p className="text-sm text-slate-600">{f.profile.email || "—"}</p>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" loading={saving} disabled={!dirty}>
                Save profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card id="demo">
        <CardHeader>
          <div>
            <CardTitle>Sample data</CardTitle>
            <CardDescription>
              Six months of realistic demo entries help you explore the app. Your own entries are never touched when demo data is removed.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {f.hasDemoData ? (
            <>
              <p className="text-sm text-slate-600">
                <span className="font-semibold text-slate-900">{demoCount}</span> sample transactions and {f.recurring.filter((r) => r.is_demo).length} sample schedules are loaded.
              </p>
              <Button variant="destructive" onClick={() => setConfirm("demo")}>
                <Trash2 /> Remove demo data
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">No sample data loaded.</p>
              <Button
                variant="outline"
                loading={loadingDemo}
                onClick={async () => {
                  setLoadingDemo(true);
                  try {
                    const n = await f.loadDemoData();
                    toast.success(`Loaded ${n} sample transactions`);
                  } catch (e) {
                    toast.error(String(e));
                  } finally {
                    setLoadingDemo(false);
                  }
                }}
              >
                <Database /> Load sample data
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Export</CardTitle>
            <CardDescription>Download every transaction as a CSV file (opens in Excel / Google Sheets). Monthly PDF reports are on the Monthly Reports page; the yearly summary is on Statistics.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            disabled={!f.transactions.length}
            onClick={() =>
              exportTransactionsCSV(
                [...f.transactions].sort((a, b) => a.transaction_date.localeCompare(b.transaction_date)),
                f.categoryMap,
                { businessName: f.profile.business_name, period: "All time" },
                `envoice-all-transactions-${toISODate(new Date())}.csv`,
              )
            }
          >
            <Download /> Export all transactions
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-slate-400" /> Storage & security
            </CardTitle>
            <CardDescription>
              {f.mode === "supabase"
                ? "Signed in with Supabase Auth. Row Level Security ensures only you can read or change your financial data."
                : "Local mode: data is stored only in this browser. Add your Supabase URL and anon key to .env.local to enable sign-in and secure cloud sync."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {f.mode === "supabase" ? (
            <Button variant="outline" onClick={() => f.signOut()}>
              <LogOut /> Sign out
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setConfirm("reset")}>
              <RotateCcw /> Erase all local data
            </Button>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirm === "demo"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Remove all demo data?"
        description={`${demoCount} sample transactions and the sample recurring schedules will be deleted. Transactions you entered yourself stay.`}
        confirmLabel="Remove demo data"
        onConfirm={async () => {
          try {
            await f.removeDemoData();
            toast.success("Demo data removed");
          } catch (e) {
            toast.error(String(e));
            throw e;
          }
        }}
      />
      <ConfirmDialog
        open={confirm === "reset"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Erase everything in this browser?"
        description="All transactions, categories and schedules stored locally will be permanently deleted and default categories restored. This can't be undone."
        confirmLabel="Erase everything"
        onConfirm={async () => {
          await f.resetLocal();
          toast.success("Local data erased");
        }}
      />
    </div>
  );
}
