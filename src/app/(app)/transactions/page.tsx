"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Plus, Search, SearchX, X } from "lucide-react";
import { useFinance } from "@/lib/store";
import { totals } from "@/lib/analytics";
import { formatDate, formatINR, toISODate } from "@/lib/format";
import { exportTransactionsCSV } from "@/lib/export";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionTable } from "@/components/transaction-table";

type TypeFilter = "all" | "income" | "expense";
type SortKey = "date" | "amount";
const PAGE_SIZE = 20;

export default function TransactionsPage() {
  const { transactions, categories, categoryMap, profile, openEditor } = useFinance();
  const [type, setType] = useState<TypeFilter>("all");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = transactions.filter(
      (t) =>
        (type === "all" || t.transaction_type === type) &&
        (!category || t.category_id === category) &&
        (!from || t.transaction_date >= from) &&
        (!to || t.transaction_date <= to) &&
        (!needle || t.title.toLowerCase().includes(needle) || (t.notes ?? "").toLowerCase().includes(needle)),
    );
    const m = sort.dir === "asc" ? 1 : -1;
    rows.sort((a, b) =>
      sort.key === "date"
        ? m * (a.transaction_date.localeCompare(b.transaction_date) || a.created_at.localeCompare(b.created_at))
        : m * (a.amount - b.amount),
    );
    return rows;
  }, [transactions, type, category, from, to, q, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const sum = totals(filtered);
  const anyFilter = type !== "all" || category || from || to || q;

  const reset = () => {
    setType("all");
    setCategory("");
    setFrom("");
    setTo("");
    setQ("");
    setPage(1);
  };
  const upd = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  const catOptions = categories.filter((c) => type === "all" || c.category_type === type);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        description="All income and expenses in one place"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={!filtered.length}
              onClick={() =>
                exportTransactionsCSV(
                  filtered,
                  categoryMap,
                  {
                    businessName: profile.business_name,
                    period: from || to ? `${from ? formatDate(from) : "start"} – ${to ? formatDate(to) : "today"}` : "All time",
                  },
                  `envoice-transactions-${toISODate(new Date())}.csv`,
                )
              }
            >
              <Download /> Export CSV
            </Button>
            <Button size="sm" variant="income" onClick={() => openEditor({ type: "income" })}>
              <Plus /> Income
            </Button>
            <Button size="sm" variant="expense" onClick={() => openEditor({ type: "expense" })}>
              <Plus /> Expense
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <Segmented
            value={type}
            onChange={upd((v: TypeFilter) => {
              setType(v);
              if (v !== "all" && category && categoryMap.get(category)?.category_type !== v) setCategory("");
            })}
            options={[
              { value: "all", label: "All" },
              { value: "income", label: "Income" },
              { value: "expense", label: "Expenses" },
            ]}
          />
          <div className="relative min-w-0 flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => upd(setQ)(e.target.value)} placeholder="Search description or notes" className="pl-9" aria-label="Search transactions" />
          </div>
          <Select value={category} onChange={(e) => upd(setCategory)(e.target.value)} className="lg:w-56" aria-label="Filter by category">
            <option value="">All categories</option>
            {(["income", "expense"] as const).map(
              (tp) =>
                catOptions.some((c) => c.category_type === tp) && (
                  <optgroup key={tp} label={tp === "income" ? "Income" : "Expense"}>
                    {catOptions
                      .filter((c) => c.category_type === tp)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.category_name}
                        </option>
                      ))}
                  </optgroup>
                ),
            )}
          </Select>
          <div className="flex items-center gap-2">
            <Input type="date" value={from} onChange={(e) => upd(setFrom)(e.target.value)} aria-label="From date" className="w-[150px]" />
            <span className="text-sm text-slate-400">to</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => upd(setTo)(e.target.value)} aria-label="To date" className="w-[150px]" />
          </div>
          {anyFilter && (
            <Button variant="ghost" size="sm" onClick={reset}>
              <X /> Clear
            </Button>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span className="text-slate-500">
            <span className="font-semibold text-slate-900">{filtered.length.toLocaleString("en-IN")}</span> transactions
          </span>
          <span className="text-slate-500">
            In <span className="tabular font-semibold text-emerald-600">{formatINR(sum.income)}</span>
          </span>
          <span className="text-slate-500">
            Out <span className="tabular font-semibold text-rose-600">{formatINR(sum.expense)}</span>
          </span>
          <span className="text-slate-500">
            Net <span className={cn("tabular font-semibold", sum.net >= 0 ? "text-blue-600" : "text-red-600")}>{formatINR(sum.net)}</span>
          </span>
        </div>
        <div className="flex items-center gap-1 text-sm">
          <span className="mr-1 text-slate-500">Sort</span>
          {(["date", "amount"] as const).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={sort.key === k ? "outline" : "ghost"}
              onClick={() => setSort((s) => ({ key: k, dir: s.key === k && s.dir === "desc" ? "asc" : "desc" }))}
            >
              {k === "date" ? "Date" : "Amount"}
              {sort.key === k && (sort.dir === "desc" ? <ArrowDown /> : <ArrowUp />)}
            </Button>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        {rows.length ? (
          <TransactionTable rows={rows} />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Plus}
            title="No transactions yet"
            description="Add your first income or expense to get started."
            action={<Button onClick={() => openEditor({ type: "income" })}>Add transaction</Button>}
          />
        ) : (
          <EmptyState
            icon={SearchX}
            title="No transactions match these filters"
            description="Try clearing a filter or widening the date range."
            action={
              <Button variant="outline" onClick={reset}>
                Clear filters
              </Button>
            }
          />
        )}
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <span className="text-sm text-slate-600">
              Page {current} of {pages}
            </span>
            <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
