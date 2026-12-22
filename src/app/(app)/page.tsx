"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import {
  ArrowRight, BarChart3, CalendarClock, Database, HeartPulse, PiggyBank, Receipt, TrendingDown, TrendingUp, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import {
  RANGE_LABELS, byCategory, financialHealth, inRange, monthlySeries, previousRange, scheduleWindow, topWithOthers, totals,
} from "@/lib/analytics";
import { formatDate, formatINR, toISODate } from "@/lib/format";
import { pctChange, cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { RangeFilter, useActiveRange } from "@/components/range-filter";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { DonutWithLegend, IncomeExpenseBars } from "@/components/charts/charts";
import { TransactionTable } from "@/components/transaction-table";
import { CategoryIcon } from "@/components/category-icon";

const COMPARE: Record<string, string> = {
  this_month: "vs last month",
  last_month: "vs month before",
  last_3: "vs previous 3 months",
  last_6: "vs previous 6 months",
  this_year: "vs last year",
  custom: "vs previous period",
};

export default function DashboardPage() {
  const f = useFinance();
  const { transactions, categoryMap, rangePreset, year, today } = f;
  const range = useActiveRange();

  const stats = useMemo(() => {
    const cur = transactions.filter((t) => inRange(t, range));
    const prevR = previousRange(rangePreset, range);
    const prev = transactions.filter((t) => inRange(t, prevR));
    return { cur, t: totals(cur), p: totals(prev) };
  }, [transactions, range, rangePreset]);

  const monthly = useMemo(() => monthlySeries(transactions, year), [transactions, year]);
  const incomeCats = useMemo(() => topWithOthers(byCategory(stats.cur, "income", categoryMap)), [stats.cur, categoryMap]);
  const expenseCats = useMemo(() => topWithOthers(byCategory(stats.cur, "expense", categoryMap)), [stats.cur, categoryMap]);
  const recent = useMemo(
    () =>
      [...stats.cur]
        .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at))
        .slice(0, 10),
    [stats.cur],
  );
  const { t, p } = stats;
  const health = financialHealth(t.income, t.expense);
  const compare = COMPARE[rangePreset];

  if (transactions.length === 0) return <FirstRun />;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description={`Showing ${RANGE_LABELS[rangePreset].toLowerCase()} · ${formatDate(range.start)} – ${formatDate(range.end)}`} actions={<RangeFilter />} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Income" value={formatINR(t.income)} icon={TrendingUp} tone="income" change={pctChange(t.income, p.income)} compareLabel={compare} />
        <StatCard label="Total Expenses" value={formatINR(t.expense)} icon={TrendingDown} tone="expense" change={pctChange(t.expense, p.expense)} goodWhenUp={false} compareLabel={compare} />
        <StatCard
          label={t.net >= 0 ? "Net Profit" : "Net Loss"}
          value={formatINR(t.net)}
          icon={PiggyBank}
          tone={t.net >= 0 ? "profit" : "loss"}
          change={pctChange(t.net, p.net)}
          compareLabel={compare}
        />
        <StatCard label="Total Transactions" value={t.count.toLocaleString("en-IN")} icon={Receipt} tone="neutral" neutralChange change={pctChange(t.count, p.count)} compareLabel={compare} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Monthly Income vs Expenses</CardTitle>
              <CardDescription>January – December {year}. Change the year from the top bar.</CardDescription>
            </div>
            <YearTotals income={monthly.reduce((s, m) => s + m.income, 0)} expense={monthly.reduce((s, m) => s + m.expense, 0)} />
          </CardHeader>
          <CardContent className="pt-3">
            <IncomeExpenseBars data={monthly} xKey="month" highlight={year === today.getFullYear() ? today.getMonth() : undefined} />
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <HealthCard health={health} income={t.income} expense={t.expense} />
          <UpcomingCard />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Income Breakdown</CardTitle>
              <CardDescription>Where your money comes from</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {incomeCats.length ? (
              <DonutWithLegend rows={incomeCats} total={t.income} centerLabel="Income" />
            ) : (
              <EmptyState icon={Wallet} title="No income in this period" description="Income you record will be grouped by category here." />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Expense Breakdown</CardTitle>
              <CardDescription>Where your money goes</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {expenseCats.length ? (
              <DonutWithLegend rows={expenseCats} total={t.expense} centerLabel="Expenses" />
            ) : (
              <EmptyState icon={Receipt} title="No expenses in this period" description="Expenses you record will be grouped by category here." />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Latest 10 in the selected period</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/transactions">
              View all <ArrowRight />
            </Link>
          </Button>
        </CardHeader>
        {recent.length ? (
          <TransactionTable rows={recent} />
        ) : (
          <EmptyState icon={BarChart3} title="No transactions in this period" description="Try a wider date range, or add a transaction with Quick Add." />
        )}
      </Card>
    </div>
  );
}

function YearTotals({ income, expense }: { income: number; expense: number }) {
  return (
    <div className="flex gap-5 text-right">
      <div>
        <p className="text-xs text-slate-500">Income</p>
        <p className="tabular text-sm font-semibold text-emerald-600">{formatINR(income)}</p>
      </div>
      <div>
        <p className="text-xs text-slate-500">Expenses</p>
        <p className="tabular text-sm font-semibold text-rose-600">{formatINR(expense)}</p>
      </div>
    </div>
  );
}

function HealthCard({ health, income, expense }: { health: ReturnType<typeof financialHealth>; income: number; expense: number }) {
  const color = { good: "bg-emerald-500", watch: "bg-amber-500", attention: "bg-red-500", none: "bg-slate-300" }[health.level];
  const text = { good: "text-emerald-700", watch: "text-amber-700", attention: "text-red-600", none: "text-slate-600" }[health.level];
  const ratio = Number.isFinite(health.ratio) ? Math.min(health.ratio, 150) : 150;
  const margin = income > 0 ? ((income - expense) / income) * 100 : 0;
  return (
    <Card>
      <CardHeader className="pb-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <HeartPulse className="size-4 text-slate-400" /> Financial health
          </CardTitle>
          <CardDescription>A quick read on this period – not a formal rating</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <p className={cn("text-base font-semibold", text)}>{health.label}</p>
        <p className="mt-1 text-sm text-slate-600">{health.message}</p>
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-xs text-slate-500">
            <span>Expense-to-income ratio</span>
            <span className="tabular font-medium text-slate-700">{Number.isFinite(health.ratio) ? `${health.ratio.toFixed(0)}%` : "—"}</span>
          </div>
          <div className="relative h-2 rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", color)} style={{ width: `${(ratio / 150) * 100}%` }} />
            <div className="absolute inset-y-[-3px] w-px bg-slate-400" style={{ left: `${(100 / 150) * 100}%` }} title="Break-even" />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>0%</span>
            <span style={{ marginLeft: "30%" }}>break-even</span>
            <span>150%</span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Profit margin</p>
            <p className="tabular font-semibold text-slate-900">{margin.toFixed(1)}%</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Net for period</p>
            <p className={cn("tabular font-semibold", income - expense >= 0 ? "text-blue-600" : "text-red-600")}>{formatINR(income - expense)}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function UpcomingCard() {
  const { recurring, transactions, today, categoryMap, openEditor } = useFinance();
  const todayIso = toISODate(today);
  const items = useMemo(
    () =>
      scheduleWindow(recurring, transactions, toISODate(addDays(today, -45)), toISODate(addDays(today, 14)), todayIso)
        .filter((i) => i.status !== "paid")
        .slice(0, 4),
    [recurring, transactions, today, todayIso],
  );
  return (
    <Card>
      <CardHeader className="pb-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-4 text-slate-400" /> Scheduled expenses
          </CardTitle>
          <CardDescription>Due in the next 14 days or overdue</CardDescription>
        </div>
        <Link href="/recurring" className="text-xs font-medium text-blue-600 hover:underline">
          Manage
        </Link>
      </CardHeader>
      <CardContent className="pt-2">
        {items.length === 0 ? (
          <p className="py-3 text-sm text-slate-500">{recurring.length ? "Nothing due right now. 🎉" : "No recurring expenses set up yet."}</p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((i) => {
              const c = i.rule.category_id ? categoryMap.get(i.rule.category_id) : undefined;
              return (
                <li key={`${i.rule.id}-${i.dueDate}`} className="flex items-center gap-3 rounded-lg border border-dashed border-slate-200 p-2.5">
                  <CategoryIcon icon={c?.icon} color={c?.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{i.rule.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatINR(i.rule.amount)} · due {formatDate(i.dueDate)}
                    </p>
                  </div>
                  {i.status === "overdue" ? <Badge tone="expense">Overdue</Badge> : <Badge tone="outline">Scheduled</Badge>}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      openEditor({
                        type: "expense",
                        preset: {
                          title: i.rule.title,
                          amount: i.rule.amount,
                          category_id: i.rule.category_id,
                          payment_mode: i.rule.payment_mode,
                          transaction_date: i.dueDate < toISODate(today) ? toISODate(today) : i.dueDate,
                          recurring_id: i.rule.id,
                          recurring_date: i.dueDate,
                        },
                      })
                    }
                  >
                    Pay
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function FirstRun() {
  const { loadDemoData, openEditor, mode } = useFinance();
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Welcome to Envoice" />
      <Card>
        <EmptyState
          className="py-16"
          icon={Wallet}
          title="No transactions yet"
          description="Record your first income or expense to see your cash flow, profit and category breakdowns here. Or explore with six months of sample data – you can remove it any time from Settings."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="income" onClick={() => openEditor({ type: "income" })}>
                Add income
              </Button>
              <Button variant="expense" onClick={() => openEditor({ type: "expense" })}>
                Add expense
              </Button>
              <Button
                variant="outline"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const n = await loadDemoData();
                    toast.success(`Loaded ${n} sample transactions`);
                  } catch (e) {
                    toast.error("Could not load sample data", { description: e instanceof Error ? e.message : String(e) });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Database /> Load sample data
              </Button>
            </div>
          }
        />
      </Card>
      {mode === "local" && <p className="text-center text-xs text-slate-400">Local mode · data is stored in this browser only.</p>}
    </div>
  );
}
