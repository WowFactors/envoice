"use client";

import { useMemo, useState } from "react";
import { addDays, addWeeks, format, startOfWeek } from "date-fns";
import { CalendarRange, ChevronLeft, ChevronRight, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { useFinance } from "@/lib/store";
import { dailySeries, inRange, totals } from "@/lib/analytics";
import { formatDate, formatINR, toISODate } from "@/lib/format";
import { cn, pctChange } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IncomeExpenseBars } from "@/components/charts/charts";
import { TransactionTable } from "@/components/transaction-table";
import { EmptyState } from "@/components/ui/empty-state";

export default function WeeklyReportPage() {
  const { transactions, today } = useFinance();
  const thisWeek = startOfWeek(today, { weekStartsOn: 1 });
  const [offset, setOffset] = useState(0);
  const start = addWeeks(thisWeek, offset);
  const end = addDays(start, 6);
  const range = { start: toISODate(start), end: toISODate(end) };
  const prev = { start: toISODate(addDays(start, -7)), end: toISODate(addDays(start, -1)) };

  const data = useMemo(() => {
    const cur = transactions.filter((t) => inRange(t, range));
    return {
      cur: [...cur].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date)),
      t: totals(cur),
      p: totals(transactions.filter((t) => inRange(t, prev))),
      days: dailySeries(cur, start),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, range.start]);

  const todayIdx = offset === 0 ? (today.getDay() + 6) % 7 : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly Report"
        description="Monday to Sunday income and expenses"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setOffset((o) => o - 1)}>
              <ChevronLeft /> Previous
            </Button>
            <Button variant={offset === 0 ? "default" : "outline"} size="sm" onClick={() => setOffset(0)}>
              Current week
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOffset((o) => o + 1)}>
              Next <ChevronRight />
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2 text-sm text-slate-600">
        <CalendarRange className="size-4 text-slate-400" />
        <span className="font-medium text-slate-900">
          {formatDate(start)} – {formatDate(end)}
        </span>
        <span className="text-slate-400">· Week {format(start, "I")} of {format(start, "RRRR")}</span>
        {offset === 0 && <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-blue-700">This week</span>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Income this week" value={formatINR(data.t.income)} icon={TrendingUp} tone="income" change={pctChange(data.t.income, data.p.income)} compareLabel="vs previous week" />
        <StatCard label="Expenses this week" value={formatINR(data.t.expense)} icon={TrendingDown} tone="expense" goodWhenUp={false} change={pctChange(data.t.expense, data.p.expense)} compareLabel="vs previous week" />
        <StatCard label="Net balance" value={formatINR(data.t.net)} icon={PiggyBank} tone={data.t.net >= 0 ? "profit" : "loss"} change={pctChange(data.t.net, data.p.net)} compareLabel="vs previous week" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Daily Income vs Expenses</CardTitle>
              <CardDescription>Hover a day for exact amounts</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <IncomeExpenseBars data={data.days} xKey="day" highlight={todayIdx} height={280} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Daily breakdown</CardTitle>
          </CardHeader>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2 font-medium">Day</th>
                <th className="px-2 py-2 text-right font-medium">In</th>
                <th className="px-2 py-2 text-right font-medium">Out</th>
                <th className="px-5 py-2 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {data.days.map((d, i) => (
                <tr key={d.date} className={cn("border-b border-slate-100 last:border-0", i === todayIdx && "bg-blue-50/50")}>
                  <td className="px-5 py-2.5">
                    <span className="font-medium text-slate-800">{d.day}</span> <span className="text-xs text-slate-400">{formatDate(d.date).slice(0, 5)}</span>
                  </td>
                  <td className="px-2 py-2.5 text-right text-emerald-600">{d.income ? formatINR(d.income) : "–"}</td>
                  <td className="px-2 py-2.5 text-right text-rose-600">{d.expense ? formatINR(d.expense) : "–"}</td>
                  <td className={cn("px-5 py-2.5 text-right font-medium", d.net > 0 ? "text-blue-600" : d.net < 0 ? "text-red-600" : "text-slate-400")}>{d.net ? formatINR(d.net) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Transactions this week</CardTitle>
        </CardHeader>
        {data.cur.length ? (
          <TransactionTable rows={data.cur} />
        ) : (
          <EmptyState icon={CalendarRange} title="No transactions this week" description="Use Previous / Next to look at other weeks." />
        )}
      </Card>
    </div>
  );
}
