"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, Printer, Sheet, TrendingDown, TrendingUp, PiggyBank, Percent } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import { byCategory, inRange, monthRange, totals, type CategoryAmount } from "@/lib/analytics";
import { MONTHS_LONG, formatDate, formatINR, formatPercent } from "@/lib/format";
import { exportReportPDF, exportTransactionsCSV } from "@/lib/export";
import { cn, pctChange, profitMargin } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";

export default function MonthlyReportPage() {
  const { transactions, categoryMap, today, profile } = useFinance();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [busy, setBusy] = useState(false);

  const range = monthRange(ym.y, ym.m);
  const prevYm = ym.m === 0 ? { y: ym.y - 1, m: 11 } : { y: ym.y, m: ym.m - 1 };
  const prevRange = monthRange(prevYm.y, prevYm.m);

  const r = useMemo(() => {
    const cur = transactions.filter((t) => inRange(t, range));
    const prev = transactions.filter((t) => inRange(t, prevRange));
    return {
      cur,
      t: totals(cur),
      p: totals(prev),
      income: byCategory(cur, "income", categoryMap),
      expense: byCategory(cur, "expense", categoryMap),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, categoryMap, range.start, prevRange.start]);

  const margin = profitMargin(r.t.income, r.t.expense);
  const prevMargin = profitMargin(r.p.income, r.p.expense);
  const label = `${MONTHS_LONG[ym.m]} ${ym.y}`;
  const prevLabel = `${MONTHS_LONG[prevYm.m]} ${prevYm.y}`;
  const years = Array.from(new Set([today.getFullYear(), ...transactions.map((t) => Number(t.transaction_date.slice(0, 4)))])).sort((a, b) => b - a);
  const shift = (d: number) => setYm(({ y, m }) => ({ y: y + Math.floor((m + d) / 12), m: (((m + d) % 12) + 12) % 12 }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Report"
        description={`${profile.business_name} · ${formatDate(range.start)} – ${formatDate(range.end)}`}
        actions={
          <>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous month">
                <ChevronLeft />
              </Button>
              <Select aria-label="Month" value={ym.m} onChange={(e) => setYm({ ...ym, m: Number(e.target.value) })} className="w-32">
                {MONTHS_LONG.map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </Select>
              <Select aria-label="Year" value={ym.y} onChange={(e) => setYm({ ...ym, y: Number(e.target.value) })} className="w-24">
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </Select>
              <Button variant="outline" size="icon-sm" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRight />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!r.cur.length}
              onClick={() =>
                exportTransactionsCSV(r.cur, categoryMap, { businessName: profile.business_name, period: label }, `envoice-${ym.y}-${String(ym.m + 1).padStart(2, "0")}.csv`)
              }
            >
              <Sheet /> CSV
            </Button>
            <Button
              size="sm"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await exportReportPDF({
                    businessName: profile.business_name,
                    title: "Monthly Report",
                    period: label,
                    totals: r.t,
                    income: r.income,
                    expense: r.expense,
                    previous: { label: prevLabel, totals: r.p },
                    filename: `envoice-report-${ym.y}-${String(ym.m + 1).padStart(2, "0")}.pdf`,
                  });
                } catch (e) {
                  toast.error("PDF export failed", { description: String(e) });
                } finally {
                  setBusy(false);
                }
              }}
            >
              <FileDown /> PDF
            </Button>
          </>
        }
      />

      <h2 className="hidden text-lg font-semibold print:block">{label}</h2>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Income" value={formatINR(r.t.income)} icon={TrendingUp} tone="income" change={pctChange(r.t.income, r.p.income)} compareLabel={`vs ${MONTHS_LONG[prevYm.m]}`} />
        <StatCard label="Total Expenses" value={formatINR(r.t.expense)} icon={TrendingDown} tone="expense" goodWhenUp={false} change={pctChange(r.t.expense, r.p.expense)} compareLabel={`vs ${MONTHS_LONG[prevYm.m]}`} />
        <StatCard label={r.t.net >= 0 ? "Net Profit" : "Net Loss"} value={formatINR(r.t.net)} icon={PiggyBank} tone={r.t.net >= 0 ? "profit" : "loss"} change={pctChange(r.t.net, r.p.net)} compareLabel={`vs ${MONTHS_LONG[prevYm.m]}`} />
        <StatCard label="Transactions" value={String(r.t.count)} icon={Percent} tone="neutral" hint={`${r.t.incomeCount} income · ${r.t.expenseCount} expense`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CategoryReport title="Monthly Income Report" rows={r.income} total={r.t.income} tone="income" />
        <CategoryReport title="Monthly Expense Report" rows={r.expense} total={r.t.expense} tone="expense" />
      </div>

      <Card className="print-break">
        <CardHeader>
          <div>
            <CardTitle>Monthly Profit Analysis</CardTitle>
            <CardDescription>Profit margin = Net profit ÷ Total income × 100</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 font-medium">Metric</th>
                <th className="py-2 text-right font-medium">{label}</th>
                <th className="py-2 text-right font-medium">{prevLabel}</th>
                <th className="py-2 text-right font-medium">Change</th>
              </tr>
            </thead>
            <tbody className="tabular">
              <Row name="Total income" a={r.t.income} b={r.p.income} />
              <Row name="Total expenses" a={r.t.expense} b={r.p.expense} invert />
              <Row name="Net profit / loss" a={r.t.net} b={r.p.net} strong />
              <tr className="border-t border-slate-100">
                <td className="py-2.5 text-slate-700">Profit margin</td>
                <td className="py-2.5 text-right font-semibold">{margin.toFixed(1)}%</td>
                <td className="py-2.5 text-right text-slate-500">{prevMargin.toFixed(1)}%</td>
                <td className={cn("py-2.5 text-right font-medium", margin - prevMargin >= 0 ? "text-emerald-600" : "text-red-600")}>
                  {(margin - prevMargin >= 0 ? "+" : "") + (margin - prevMargin).toFixed(1)} pts
                </td>
              </tr>
            </tbody>
          </table>
          {r.t.income === 0 && <p className="mt-3 text-xs text-slate-500">No income recorded this month, so the margin shows 0%.</p>}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ name, a, b, invert, strong }: { name: string; a: number; b: number; invert?: boolean; strong?: boolean }) {
  const ch = pctChange(a, b);
  const good = ch !== null && (invert ? ch < 0 : ch > 0);
  return (
    <tr className="border-t border-slate-100">
      <td className={cn("py-2.5 text-slate-700", strong && "font-medium text-slate-900")}>{name}</td>
      <td className={cn("py-2.5 text-right font-semibold", strong && a < 0 && "text-red-600")}>{formatINR(a)}</td>
      <td className="py-2.5 text-right text-slate-500">{formatINR(b)}</td>
      <td className={cn("py-2.5 text-right font-medium", ch === null || ch === 0 ? "text-slate-400" : good ? "text-emerald-600" : "text-red-600")}>
        {ch === null ? "—" : formatPercent(ch)}
      </td>
    </tr>
  );
}

function CategoryReport({ title, rows, total, tone }: { title: string; rows: CategoryAmount[]; total: number; tone: "income" | "expense" }) {
  return (
    <Card className="print-break">
      <CardHeader className="pb-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>Grouped by category</CardDescription>
        </div>
      </CardHeader>
      {rows.length ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-2 font-medium">Category</th>
              <th className="px-3 py-2 text-right font-medium">Share</th>
              <th className="px-5 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="px-5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <CategoryIcon icon={r.icon} color={r.color} size="sm" />
                    <span className="text-slate-800">{r.name}</span>
                    <span className="text-xs text-slate-400">×{r.count}</span>
                  </div>
                </td>
                <td className="tabular px-3 py-2.5 text-right text-slate-500">{r.share.toFixed(1)}%</td>
                <td className="tabular px-5 py-2.5 text-right font-medium text-slate-900">{formatINR(r.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="px-5 py-3 font-semibold text-slate-900">Total</td>
              <td />
              <td className={cn("tabular px-5 py-3 text-right font-semibold", tone === "income" ? "text-emerald-600" : "text-rose-600")}>{formatINR(total)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <p className="px-5 pb-6 pt-2 text-sm text-slate-500">No {tone} recorded this month.</p>
      )}
    </Card>
  );
}
