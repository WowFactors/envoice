"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarCheck, CalendarX, Coins, FileDown, Gauge, Sheet, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import { byCategory, financialHealth, monthlySeries, totals } from "@/lib/analytics";
import { MONTHS_LONG, formatINR, formatPercent } from "@/lib/format";
import { downloadCSV, exportReportPDF } from "@/lib/export";
import { cn, pctChange, profitMargin } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GrowthLines, IncomeExpenseBars, ProfitTrend, RankedList } from "@/components/charts/charts";

export default function StatisticsPage() {
  const { transactions, categoryMap, year, today, profile } = useFinance();
  const [busy, setBusy] = useState(false);

  const s = useMemo(() => {
    const yearTx = transactions.filter((t) => t.transaction_date.startsWith(String(year)));
    const months = monthlySeries(transactions, year);
    const isCurrent = year === today.getFullYear();
    const lastIdx = isCurrent ? today.getMonth() : 11;
    // Months that have happened (and have any activity) count towards averages.
    const firstIdx = Math.max(0, months.findIndex((m) => m.income || m.expense));
    const elapsed = months.slice(Math.min(firstIdx, lastIdx), lastIdx + 1);
    const active = elapsed.filter((m) => m.income || m.expense);
    const t = totals(yearTx);
    const startDay = new Date(year, 0, 1);
    const endDay = isCurrent ? today : new Date(year, 11, 31);
    const firstTx = yearTx.reduce<string | null>((min, x) => (!min || x.transaction_date < min ? x.transaction_date : min), null);
    const from = firstTx ? new Date(Math.max(startDay.getTime(), new Date(firstTx).getTime())) : startDay;
    const days = Math.max(1, Math.round((endDay.getTime() - from.getTime()) / 86400000) + 1);
    const growth = elapsed.map((m, i) => ({
      ...m,
      incomeGrowth: i ? pctChange(m.income, elapsed[i - 1].income) : null,
      expenseGrowth: i ? pctChange(m.expense, elapsed[i - 1].expense) : null,
    }));
    const hiIncome = active.length ? active.reduce((a, b) => (b.income > a.income ? b : a)) : null;
    const hiExpense = active.length ? active.reduce((a, b) => (b.expense > a.expense ? b : a)) : null;
    const cur = elapsed[elapsed.length - 1];
    const prev = elapsed[elapsed.length - 2];
    return {
      yearTx,
      months,
      elapsed,
      growth,
      t,
      avgDailyExpense: t.expense / days,
      avgMonthlyIncome: active.length ? t.income / active.length : 0,
      avgMonthlyExpense: active.length ? t.expense / active.length : 0,
      hiIncome,
      hiExpense,
      cur,
      prev,
      income: byCategory(yearTx, "income", categoryMap),
      expense: byCategory(yearTx, "expense", categoryMap),
      profitableMonths: active.filter((m) => m.net > 0).length,
      activeMonths: active.length,
    };
  }, [transactions, categoryMap, year, today]);

  const health = financialHealth(s.t.income, s.t.expense);
  const margin = profitMargin(s.t.income, s.t.expense);

  const exportYear = async () => {
    setBusy(true);
    try {
      await exportReportPDF({
        businessName: profile.business_name,
        title: "Yearly Summary",
        period: `January – December ${year}`,
        totals: s.t,
        income: s.income,
        expense: s.expense,
        months: s.months,
        filename: `envoice-yearly-summary-${year}.pdf`,
      });
    } catch (e) {
      toast.error("PDF export failed", { description: String(e) });
    } finally {
      setBusy(false);
    }
  };

  const exportYearCSV = () =>
    downloadCSV(
      [
        [profile.business_name],
        ["Yearly summary", String(year)],
        [],
        ["Month", "Income", "Expenses", "Net profit", "Profit margin %"],
        ...s.months.map((m) => [MONTHS_LONG[m.monthIndex], m.income.toFixed(2), m.expense.toFixed(2), m.net.toFixed(2), profitMargin(m.income, m.expense).toFixed(1)]),
        ["Total", s.t.income.toFixed(2), s.t.expense.toFixed(2), s.t.net.toFixed(2), margin.toFixed(1)],
        [],
        ["Income category", "Amount", "Share %"],
        ...s.income.map((r) => [r.name, r.amount.toFixed(2), r.share.toFixed(1)]),
        [],
        ["Expense category", "Amount", "Share %"],
        ...s.expense.map((r) => [r.name, r.amount.toFixed(2), r.share.toFixed(1)]),
      ],
      `envoice-yearly-summary-${year}.csv`,
    );

  if (!s.yearTx.length)
    return (
      <div>
        <PageHeader title="Statistics" description={`Year ${year}`} />
        <Card>
          <EmptyState icon={Gauge} title={`No transactions in ${year}`} description="Pick another year from the top bar, or add transactions to see trends." />
        </Card>
      </div>
    );

  const incomeMoM = s.prev ? pctChange(s.cur.income, s.prev.income) : null;
  const expenseMoM = s.prev ? pctChange(s.cur.expense, s.prev.expense) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statistics"
        description={`Analytics for ${year} · change the year from the top bar`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportYearCSV}>
              <Sheet /> Yearly CSV
            </Button>
            <Button size="sm" onClick={exportYear} loading={busy}>
              <FileDown /> Yearly summary PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={ArrowUpRight} tone="income" label="Income growth (MoM)" value={incomeMoM === null ? "—" : formatPercent(incomeMoM)} sub={s.prev ? `${MONTHS_LONG[s.cur.monthIndex]} vs ${MONTHS_LONG[s.prev.monthIndex]}` : "Needs two months of data"} good={incomeMoM !== null && incomeMoM >= 0} />
        <Metric icon={ArrowDownRight} tone="expense" label="Expense growth (MoM)" value={expenseMoM === null ? "—" : formatPercent(expenseMoM)} sub={s.prev ? `${MONTHS_LONG[s.cur.monthIndex]} vs ${MONTHS_LONG[s.prev.monthIndex]}` : "Needs two months of data"} good={expenseMoM !== null && expenseMoM <= 0} />
        <Metric icon={Coins} tone="neutral" label="Average daily expenses" value={formatINR(Math.round(s.avgDailyExpense))} sub="Across days with records this year" />
        <Metric icon={Wallet} tone="neutral" label="Average monthly income" value={formatINR(Math.round(s.avgMonthlyIncome))} sub={`Over ${s.activeMonths} active month${s.activeMonths === 1 ? "" : "s"}`} />
        <Metric icon={CalendarCheck} tone="income" label="Highest income month" value={s.hiIncome ? MONTHS_LONG[s.hiIncome.monthIndex] : "—"} sub={s.hiIncome ? formatINR(s.hiIncome.income) : ""} />
        <Metric icon={CalendarX} tone="expense" label="Highest expense month" value={s.hiExpense ? MONTHS_LONG[s.hiExpense.monthIndex] : "—"} sub={s.hiExpense ? formatINR(s.hiExpense.expense) : ""} />
        <Metric icon={Gauge} tone="profit" label="Profit margin (year)" value={`${margin.toFixed(1)}%`} sub={`${formatINR(s.t.net)} net`} good={margin >= 0} />
        <Metric icon={Gauge} tone="neutral" label="Profitable months" value={`${s.profitableMonths} of ${s.activeMonths}`} sub={`Avg spend ${formatINR(Math.round(s.avgMonthlyExpense))}/month`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Income & expense growth</CardTitle>
              <CardDescription>Month-over-month movement</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <GrowthLines data={s.elapsed} xKey="month" />
            <GrowthTable rows={s.growth} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Profit trend</CardTitle>
              <CardDescription>Monthly net profit (income − expenses)</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ProfitTrend data={s.elapsed} xKey="month" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Top income categories</CardTitle>
              <CardDescription>Highest revenue sources in {year}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <RankedList rows={s.income} tone="income" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Top expense categories</CardTitle>
              <CardDescription>Highest spending in {year}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <RankedList rows={s.expense} tone="expense" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Overall financial performance – {year}</CardTitle>
            <CardDescription>{health.message}</CardDescription>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              { good: "bg-emerald-50 text-emerald-700", watch: "bg-amber-50 text-amber-800", attention: "bg-red-50 text-red-700", none: "bg-slate-100 text-slate-600" }[health.level],
            )}
          >
            {health.label}
          </span>
        </CardHeader>
        <CardContent>
          <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["Total income", formatINR(s.t.income), "text-emerald-600"],
              ["Total expenses", formatINR(s.t.expense), "text-rose-600"],
              ["Net profit", formatINR(s.t.net), s.t.net >= 0 ? "text-blue-600" : "text-red-600"],
              ["Expense ratio", Number.isFinite(health.ratio) ? `${health.ratio.toFixed(0)}%` : "—", "text-slate-900"],
            ].map(([k, v, c]) => (
              <div key={k}>
                <p className="text-xs text-slate-500">{k}</p>
                <p className={cn("tabular text-lg font-semibold", c)}>{v}</p>
              </div>
            ))}
          </div>
          <IncomeExpenseBars data={s.months} xKey="month" height={240} highlight={year === today.getFullYear() ? today.getMonth() : undefined} />
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  good,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  tone: "income" | "expense" | "profit" | "neutral";
  good?: boolean;
}) {
  const t = { income: "bg-emerald-50 text-emerald-600", expense: "bg-rose-50 text-rose-500", profit: "bg-blue-50 text-blue-600", neutral: "bg-slate-100 text-slate-600" }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <span className={cn("flex size-7 items-center justify-center rounded-md", t)}>
          <Icon className="size-4" />
        </span>
        <p className="text-xs font-medium text-slate-500">{label}</p>
      </div>
      <p className={cn("tabular mt-2.5 text-xl font-semibold", good === undefined ? "text-slate-900" : good ? "text-emerald-600" : "text-red-600")}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

function GrowthTable({ rows }: { rows: { month: string; income: number; expense: number; incomeGrowth: number | null; expenseGrowth: number | null }[] }) {
  const cell = (v: number | null, goodUp: boolean) => (
    <span className={cn(v === null ? "text-slate-300" : (goodUp ? v >= 0 : v <= 0) ? "text-emerald-600" : "text-red-600")}>{v === null ? "—" : formatPercent(v, 0)}</span>
  );
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[420px] text-xs">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="py-1.5 font-medium">Month</th>
            <th className="py-1.5 text-right font-medium">Income</th>
            <th className="py-1.5 text-right font-medium">Growth</th>
            <th className="py-1.5 text-right font-medium">Expenses</th>
            <th className="py-1.5 text-right font-medium">Growth</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.filter((r) => r.income || r.expense).map((r) => (
            <tr key={r.month} className="border-t border-slate-100">
              <td className="py-1.5 text-slate-700">{r.month}</td>
              <td className="py-1.5 text-right">{formatINR(r.income)}</td>
              <td className="py-1.5 text-right">{cell(r.incomeGrowth, true)}</td>
              <td className="py-1.5 text-right">{formatINR(r.expense)}</td>
              <td className="py-1.5 text-right">{cell(r.expenseGrowth, false)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
