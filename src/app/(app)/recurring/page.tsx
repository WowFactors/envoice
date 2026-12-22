"use client";

import { useMemo, useState } from "react";
import { addDays, addMonths } from "date-fns";
import { CalendarClock, CheckCircle2, Pause, Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import { nextOccurrence, scheduleWindow } from "@/lib/analytics";
import { PAYMENT_MODES, type Frequency, type PaymentMode, type RecurringRule } from "@/lib/types";
import { formatDate, formatINR, toISODate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryIcon } from "@/components/category-icon";
import { Segmented } from "@/components/ui/segmented";

const FREQ: Record<Frequency, string> = { weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" };

export default function RecurringPage() {
  const { recurring, transactions, today, categoryMap, openEditor, updateRecurring, deleteRecurring } = useFinance();
  const [editing, setEditing] = useState<RecurringRule | "new" | null>(null);
  const [deleting, setDeleting] = useState<RecurringRule | null>(null);
  const todayIso = toISODate(today);

  const schedule = useMemo(
    () => scheduleWindow(recurring, transactions, toISODate(addDays(today, -60)), toISODate(addMonths(today, 1)), todayIso),
    [recurring, transactions, today, todayIso],
  );
  const pending = schedule.filter((s) => s.status !== "paid");
  const paid = schedule.filter((s) => s.status === "paid").reverse().slice(0, 8);
  const monthlyCommitment = recurring
    .filter((r) => r.is_active && (!r.end_date || r.end_date >= todayIso))
    .reduce((s, r) => s + (r.frequency === "monthly" ? r.amount : r.frequency === "weekly" ? (r.amount * 52) / 12 : r.amount / 12), 0);

  const pay = (rule: RecurringRule, due: string) =>
    openEditor({
      type: "expense",
      preset: {
        title: rule.title,
        amount: rule.amount,
        category_id: rule.category_id,
        payment_mode: rule.payment_mode,
        transaction_date: due < todayIso ? todayIso : due,
        recurring_id: rule.id,
        recurring_date: due,
      },
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recurring Expenses"
        description="Schedules for rent, salaries, bills and subscriptions. A schedule is only a reminder – nothing is counted as spent until you record the payment, so totals are never duplicated."
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus /> New schedule
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Active schedules</p>
          <p className="mt-1 text-2xl font-semibold">{recurring.filter((r) => r.is_active).length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Fixed costs per month (approx.)</p>
          <p className="tabular mt-1 text-2xl font-semibold">{formatINR(Math.round(monthlyCommitment))}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Due or overdue (next 30 days)</p>
          <p className="tabular mt-1 text-2xl font-semibold">
            {formatINR(pending.reduce((s, p) => s + p.rule.amount, 0))}{" "}
            <span className="text-sm font-normal text-slate-500">· {pending.length} payments</span>
          </p>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <div>
              <CardTitle>Schedules</CardTitle>
              <CardDescription>What repeats, and when it is due next</CardDescription>
            </div>
          </CardHeader>
          {recurring.length === 0 ? (
            <EmptyState icon={Repeat} title="No recurring expenses yet" description="Add rent, salaries or subscriptions once and Envoice will remind you when each is due." action={<Button onClick={() => setEditing("new")}>New schedule</Button>} />
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {recurring.map((r) => {
                const c = r.category_id ? categoryMap.get(r.category_id) : undefined;
                const ended = r.end_date && r.end_date < todayIso;
                const next = nextOccurrence(r, today);
                return (
                  <li key={r.id} className={cn("flex flex-wrap items-center gap-3 px-5 py-3", (!r.is_active || ended) && "opacity-60")}>
                    <CategoryIcon icon={c?.icon} color={c?.color} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{r.title}</p>
                      <p className="text-xs text-slate-500">
                        {FREQ[r.frequency]} · {formatINR(r.amount)} · {c?.category_name ?? "Uncategorised"}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      {ended ? (
                        <Badge>Ended {formatDate(r.end_date!)}</Badge>
                      ) : !r.is_active ? (
                        <Badge tone="amber">Paused</Badge>
                      ) : (
                        <span className="text-slate-500">
                          Next <span className="font-medium text-slate-800">{formatDate(next)}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title={r.is_active ? "Pause" : "Resume"}
                        aria-label={r.is_active ? `Pause ${r.title}` : `Resume ${r.title}`}
                        onClick={() => updateRecurring(r.id, { is_active: !r.is_active }).catch((e) => toast.error(String(e)))}
                      >
                        {r.is_active ? <Pause /> : <Play />}
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => setEditing(r)} aria-label={`Edit ${r.title}`}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" className="hover:bg-red-50 hover:text-red-600" onClick={() => setDeleting(r)} aria-label={`Delete ${r.title}`}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader className="pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="size-4 text-slate-400" /> Upcoming & overdue
                </CardTitle>
                <CardDescription>Scheduled – not yet paid</CardDescription>
              </div>
            </CardHeader>
            {pending.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-slate-500">All caught up.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {pending.map((s) => (
                  <li key={`${s.rule.id}-${s.dueDate}`} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{s.rule.title}</p>
                      <p className="text-xs text-slate-500">
                        Due {formatDate(s.dueDate)} · {formatINR(s.rule.amount)}
                      </p>
                    </div>
                    {s.status === "overdue" ? <Badge tone="expense">Overdue</Badge> : <Badge tone="outline">Scheduled</Badge>}
                    <Button size="sm" variant="outline" onClick={() => pay(s.rule, s.dueDate)}>
                      Record payment
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle>Recently paid</CardTitle>
            </CardHeader>
            {paid.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-slate-500">No scheduled payments recorded in the last 60 days.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {paid.map((s) => (
                  <li key={`${s.rule.id}-${s.dueDate}`} className="flex items-center gap-3 px-5 py-2.5">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-slate-800">{s.rule.title}</p>
                      <p className="text-xs text-slate-500">
                        Due {formatDate(s.dueDate)} · paid {formatDate(s.payment!.transaction_date)}
                      </p>
                    </div>
                    <span className="tabular text-sm font-medium text-rose-600">−{formatINR(s.payment!.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <RuleDialog key={editing === "new" ? "new" : editing?.id ?? "none"} target={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this schedule?"
        description={`“${deleting?.title}” will stop appearing as due. Payments you already recorded stay in your transactions.`}
        confirmLabel="Delete schedule"
        onConfirm={async () => {
          try {
            await deleteRecurring(deleting!.id);
            toast.success("Schedule deleted");
          } catch (e) {
            toast.error(String(e));
            throw e;
          }
        }}
      />
    </div>
  );
}

function RuleDialog({ target, onClose }: { target: RecurringRule | "new" | null; onClose: () => void }) {
  const { categories, today, addRecurring, updateRecurring } = useFinance();
  const r = target && target !== "new" ? target : null;
  const [title, setTitle] = useState(r?.title ?? "");
  const [amount, setAmount] = useState(r ? String(r.amount) : "");
  const [categoryId, setCategoryId] = useState(r?.category_id ?? "");
  const [frequency, setFrequency] = useState<Frequency>(r?.frequency ?? "monthly");
  const [start, setStart] = useState(r?.start_date ?? toISODate(today));
  const [end, setEnd] = useState(r?.end_date ?? "");
  const [mode, setMode] = useState<PaymentMode>(r?.payment_mode ?? "Bank Transfer");
  const [notes, setNotes] = useState(r?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const er: Record<string, string> = {};
    const n = Number(amount);
    if (!title.trim()) er.title = "Name this schedule, e.g. “Office rent”.";
    if (!(n > 0) || !/^\d+(\.\d{1,2})?$/.test(amount.trim())) er.amount = "Enter an amount greater than zero.";
    if (!start) er.start = "Pick a start date.";
    if (end && end < start) er.end = "End date must be after the start date.";
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    const payload = {
      title: title.trim(),
      amount: Math.round(n * 100) / 100,
      category_id: categoryId || null,
      frequency,
      start_date: start,
      end_date: end || null,
      payment_mode: mode,
      notes: notes.trim() || null,
    };
    try {
      if (r) await updateRecurring(r.id, payload);
      else await addRecurring({ ...payload, is_active: true, is_demo: false });
      toast.success(r ? "Schedule updated" : "Schedule created");
      onClose();
    } catch (err) {
      toast.error("Could not save", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={r ? "Edit schedule" : "New recurring expense"} description="This creates reminders only. Record each payment when you actually pay.">
        <form onSubmit={save} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="r-title">Name</Label>
            <Input id="r-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Office rent" aria-invalid={!!errors.title} />
            <FieldError>{errors.title}</FieldError>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="r-amount">Amount (₹)</Label>
              <Input id="r-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-invalid={!!errors.amount} />
              <FieldError>{errors.amount}</FieldError>
            </div>
            <div>
              <Label>Frequency</Label>
              <Segmented value={frequency} onChange={setFrequency} className="w-full [&>button]:flex-1" options={(Object.keys(FREQ) as Frequency[]).map((f) => ({ value: f, label: FREQ[f] }))} />
            </div>
            <div>
              <Label htmlFor="r-start">Start date</Label>
              <Input id="r-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} aria-invalid={!!errors.start} />
              <FieldError>{errors.start}</FieldError>
            </div>
            <div>
              <Label htmlFor="r-end">
                End date <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input id="r-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} aria-invalid={!!errors.end} />
              <FieldError>{errors.end}</FieldError>
            </div>
            <div>
              <Label htmlFor="r-cat">Category</Label>
              <Select id="r-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorised</option>
                {categories
                  .filter((c) => c.category_type === "expense" && (c.is_active || c.id === categoryId))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.category_name}
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="r-mode">Payment mode</Label>
              <Select id="r-mode" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
                {PAYMENT_MODES.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="r-notes">
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </Label>
            <Textarea id="r-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              {r ? "Save changes" : "Create schedule"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
