import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Metric card. `change` is % vs the previous period; `goodWhenUp` decides colour
 * (income up = good, expenses up = bad).
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  change,
  goodWhenUp = true,
  neutralChange = false,
  hint,
  compareLabel = "vs last period",
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: "income" | "expense" | "profit" | "neutral" | "loss";
  change?: number | null;
  goodWhenUp?: boolean;
  /** Show the change without judging it good or bad (e.g. transaction counts). */
  neutralChange?: boolean;
  hint?: string;
  compareLabel?: string;
}) {
  const toneCls = {
    income: "bg-emerald-50 text-emerald-600",
    expense: "bg-rose-50 text-rose-500",
    profit: "bg-blue-50 text-blue-600",
    loss: "bg-red-50 text-red-600",
    neutral: "bg-slate-100 text-slate-600",
  }[tone];
  const up = (change ?? 0) > 0.05;
  const down = (change ?? 0) < -0.05;
  const good = !neutralChange && (goodWhenUp ? up : down);
  const bad = !neutralChange && (goodWhenUp ? down : up);
  return (
    <Card className="print-break p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", toneCls)}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className={cn("tabular mt-2 text-2xl font-semibold tracking-tight", tone === "loss" ? "text-red-600" : "text-slate-900")}>{value}</p>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-1.5 text-xs">
        {change === undefined ? (
          hint && <span className="text-slate-500">{hint}</span>
        ) : change === null ? (
          <span className="text-slate-500">No data {compareLabel}</span>
        ) : (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
                good && "bg-emerald-50 text-emerald-700",
                bad && "bg-red-50 text-red-600",
                !good && !bad && "bg-slate-100 text-slate-600",
              )}
            >
              {up ? <ArrowUpRight className="size-3.5" /> : down ? <ArrowDownRight className="size-3.5" /> : <Minus className="size-3.5" />}
              {Math.abs(change).toFixed(1)}%
            </span>
            <span className="text-slate-500">{compareLabel}</span>
          </>
        )}
      </div>
    </Card>
  );
}
