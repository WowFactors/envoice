"use client";

import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import { Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import { PAYMENT_MODES, type PaymentMode, type Transaction, type TransactionInput, type TxType } from "@/lib/types";
import { toISODate, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";

interface Props {
  type: TxType;
  transaction?: Transaction;
  preset?: Partial<TransactionInput>;
  onDone?: (t: Transaction) => void;
  onCancel?: () => void;
  compact?: boolean;
}

type Errors = Partial<Record<"title" | "amount" | "category" | "date", string>>;

const FALLBACK_QUICK: Record<TxType, string[]> = {
  expense: ["Office Rent", "Employee Salaries", "Internet Bill", "Electricity Bill", "Software Subscriptions", "Google Ads", "Staff Food & Refreshments", "Travel Expenses"],
  income: ["Students – Course Fees", "Client Projects", "Students – Workshop Fees", "Website Design Projects", "Freelance Projects", "Consulting"],
};

export function TransactionForm({ type, transaction, preset, onDone, onCancel, compact }: Props) {
  const { categories, transactions, today, addTransaction, updateTransaction, addCategory } = useFinance();
  const editing = Boolean(transaction);
  const init = transaction ?? preset ?? {};

  const [title, setTitle] = useState(init.title ?? "");
  const [amount, setAmount] = useState(init.amount ? String(init.amount) : "");
  const [categoryId, setCategoryId] = useState(init.category_id ?? "");
  const [date, setDate] = useState(init.transaction_date ?? toISODate(today));
  const [mode, setMode] = useState<PaymentMode>(init.payment_mode ?? (type === "income" ? "UPI" : "UPI"));
  const [notes, setNotes] = useState(init.notes ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [catBusy, setCatBusy] = useState(false);

  const options = useMemo(
    () => categories.filter((c) => c.category_type === type && (c.is_active || c.id === categoryId)),
    [categories, type, categoryId],
  );
  const groups = useMemo(() => {
    const g = new Map<string, typeof options>();
    for (const c of options) {
      const k = c.category_group ?? (type === "income" ? "Income sources" : "Custom");
      g.set(k, [...(g.get(k) ?? []), c]);
    }
    return [...g.entries()];
  }, [options, type]);

  // Quick-select: most used categories over the last 90 days, topped up with sensible defaults.
  const quick = useMemo(() => {
    const since = toISODate(subDays(today, 90));
    const counts = new Map<string, number>();
    for (const t of transactions)
      if (t.transaction_type === type && t.category_id && t.transaction_date >= since)
        counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
    const active = options.filter((c) => c.is_active);
    const ranked = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => active.find((c) => c.id === id))
      .filter(Boolean) as typeof options;
    for (const name of FALLBACK_QUICK[type]) {
      const c = active.find((x) => x.category_name === name);
      if (c && !ranked.includes(c)) ranked.push(c);
    }
    return ranked.slice(0, 8);
  }, [transactions, options, type, today]);

  function pickQuick(id: string, name: string) {
    setCategoryId(id);
    if (!title.trim()) setTitle(name);
    setErrors((e) => ({ ...e, category: undefined, title: undefined }));
  }

  function validate(): Errors {
    const e: Errors = {};
    if (!title.trim()) e.title = "Add a short description, e.g. “Office rent – December”.";
    const n = Number(amount);
    if (!amount.trim()) e.amount = "Enter an amount.";
    else if (!Number.isFinite(n)) e.amount = "Amount must be a number.";
    else if (n <= 0) e.amount = "Amount must be greater than zero.";
    else if (n > 1e10) e.amount = "That amount looks too large.";
    else if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) e.amount = "Use at most 2 decimal places, no symbols.";
    if (!categoryId) e.category = "Pick a category.";
    if (!date) e.date = "Pick a date.";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return; // prevent double submit
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const payload: TransactionInput = {
      transaction_type: type,
      title: title.trim(),
      amount: Math.round(Number(amount) * 100) / 100,
      category_id: categoryId,
      transaction_date: date,
      payment_mode: mode,
      notes: notes.trim() || null,
      is_demo: transaction?.is_demo ?? false,
      recurring_id: transaction?.recurring_id ?? preset?.recurring_id ?? null,
      recurring_date: transaction?.recurring_date ?? preset?.recurring_date ?? null,
    };
    try {
      const saved = editing ? await updateTransaction(transaction!.id, payload) : await addTransaction(payload);
      toast.success(editing ? "Transaction updated" : `${type === "income" ? "Income" : "Expense"} added`, {
        description: `${payload.title} · ${formatDate(payload.transaction_date)}`,
      });
      if (!editing && !onDone) {
        setTitle("");
        setAmount("");
        setNotes("");
        setErrors({});
      }
      onDone?.(saved);
    } catch (err) {
      toast.error("Could not save", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function createCategory() {
    const name = newCat?.trim();
    if (!name) return;
    setCatBusy(true);
    try {
      const c = await addCategory({
        category_name: name,
        category_type: type,
        category_group: type === "expense" ? "Custom" : null,
        icon: "tag",
        color: type === "income" ? "#059669" : "#f97316",
        is_default: false,
        is_active: true,
      });
      setCategoryId(c.id);
      setNewCat(null);
      toast.success(`Category “${name}” created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create category");
    } finally {
      setCatBusy(false);
    }
  }

  const accent = type === "income" ? "income" : "expense";

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {quick.length > 0 && !editing && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Quick select</p>
          <div className="flex flex-wrap gap-2">
            {quick.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pickQuick(c.id, c.category_name)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition-colors",
                  categoryId === c.id
                    ? type === "income"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : "border-rose-400 bg-rose-50 text-rose-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
                )}
              >
                <CategoryIcon icon={c.icon} color={c.color} size="sm" className="size-5 rounded-full [&_svg]:size-3" />
                {c.category_name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={cn("grid gap-4", !compact && "sm:grid-cols-2")}>
        <div className={cn(!compact && "sm:col-span-2")}>
          <Label htmlFor="tx-title">{type === "income" ? "Income title / description" : "Expense title / description"}</Label>
          <Input
            id="tx-title"
            value={title}
            maxLength={120}
            aria-invalid={!!errors.title}
            placeholder={type === "income" ? "e.g. UI/UX course fee – Ananya" : "e.g. Office rent – December"}
            onChange={(e) => setTitle(e.target.value)}
          />
          <FieldError>{errors.title}</FieldError>
        </div>

        <div>
          <Label htmlFor="tx-amount">Amount (₹)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
            <Input
              id="tx-amount"
              inputMode="decimal"
              value={amount}
              aria-invalid={!!errors.amount}
              placeholder="0"
              className="pl-7 text-base font-semibold tabular-nums"
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
            />
          </div>
          <FieldError>{errors.amount}</FieldError>
        </div>

        <div>
          <Label htmlFor="tx-date">Date</Label>
          <Input id="tx-date" type="date" value={date} aria-invalid={!!errors.date} onChange={(e) => setDate(e.target.value)} />
          <FieldError>{errors.date}</FieldError>
        </div>

        <div className={cn(!compact && "sm:col-span-2")}>
          <div className="mb-1.5 flex items-center justify-between">
            <Label htmlFor="tx-category" className="mb-0">
              Category
            </Label>
            {newCat === null && (
              <button type="button" onClick={() => setNewCat("")} className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                <Plus className="size-3" /> New category
              </button>
            )}
          </div>
          {newCat !== null ? (
            <div className="flex gap-2">
              <Input
                autoFocus
                value={newCat}
                placeholder="New category name"
                maxLength={60}
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void createCategory();
                  }
                }}
              />
              <Button type="button" size="icon" variant="outline" onClick={createCategory} loading={catBusy} aria-label="Save category">
                {!catBusy && <Check />}
              </Button>
              <Button type="button" size="icon" variant="ghost" onClick={() => setNewCat(null)} aria-label="Cancel">
                <X />
              </Button>
            </div>
          ) : (
            <Select id="tx-category" value={categoryId} aria-invalid={!!errors.category} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select a category…</option>
              {groups.map(([g, list]) => (
                <optgroup key={g} label={g}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.category_name}
                      {!c.is_active ? " (disabled)" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          )}
          <FieldError>{errors.category}</FieldError>
        </div>

        <div className={cn(!compact && "sm:col-span-2")}>
          <Label>Payment mode</Label>
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_MODES.map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  mode === m ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className={cn(!compact && "sm:col-span-2")}>
          <Label htmlFor="tx-notes">
            Notes <span className="font-normal text-slate-400">(optional)</span>
          </Label>
          <Textarea id="tx-notes" value={notes} maxLength={500} rows={2} onChange={(e) => setNotes(e.target.value)} placeholder="Invoice number, reference, anything useful…" />
        </div>
      </div>

      {(preset?.recurring_date || transaction?.recurring_date) && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
          Recording the scheduled payment due on {formatDate((preset?.recurring_date || transaction?.recurring_date)!)}.
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant={accent} loading={busy} className="sm:min-w-36">
          {editing ? "Save changes" : type === "income" ? "Add income" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}
