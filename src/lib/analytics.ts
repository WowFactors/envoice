import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfYear,
  format,
  getDaysInMonth,
  parseISO,
  startOfMonth,
  startOfYear,
  subMonths,
} from "date-fns";
import type { Category, RecurringRule, Transaction, TxType } from "./types";
import { MONTHS, toISODate } from "./format";

/* ----------------------------- Date ranges ----------------------------- */

export type RangePreset = "this_month" | "last_month" | "last_3" | "last_6" | "this_year" | "custom";

export const RANGE_LABELS: Record<RangePreset, string> = {
  this_month: "This Month",
  last_month: "Last Month",
  last_3: "Last 3 Months",
  last_6: "Last 6 Months",
  this_year: "This Year",
  custom: "Custom Range",
};

export interface DateRange {
  start: string; // inclusive YYYY-MM-DD
  end: string; // inclusive YYYY-MM-DD
}

export function resolveRange(preset: RangePreset, today: Date, custom?: DateRange): DateRange {
  const m = startOfMonth(today);
  switch (preset) {
    case "this_month":
      return { start: toISODate(m), end: toISODate(endOfMonth(today)) };
    case "last_month": {
      const p = subMonths(m, 1);
      return { start: toISODate(p), end: toISODate(endOfMonth(p)) };
    }
    case "last_3":
      return { start: toISODate(subMonths(m, 2)), end: toISODate(endOfMonth(today)) };
    case "last_6":
      return { start: toISODate(subMonths(m, 5)), end: toISODate(endOfMonth(today)) };
    case "this_year":
      return { start: toISODate(startOfYear(today)), end: toISODate(endOfYear(today)) };
    case "custom":
      return custom ?? { start: toISODate(m), end: toISODate(endOfMonth(today)) };
  }
}

/** The period of the same length immediately before `range` (calendar-aware for month/year presets). */
export function previousRange(preset: RangePreset, range: DateRange): DateRange {
  const s = parseISO(range.start);
  const e = parseISO(range.end);
  const monthShift = { this_month: 1, last_month: 1, last_3: 3, last_6: 6, this_year: 12 } as const;
  if (preset !== "custom") {
    const n = monthShift[preset];
    return { start: toISODate(subMonths(s, n)), end: toISODate(endOfMonth(subMonths(e, n))) };
  }
  const days = differenceInCalendarDays(e, s) + 1;
  return { start: toISODate(addDays(s, -days)), end: toISODate(addDays(s, -1)) };
}

export function inRange(t: Transaction, r: DateRange) {
  return t.transaction_date >= r.start && t.transaction_date <= r.end;
}

export function monthRange(year: number, monthIndex: number): DateRange {
  const d = new Date(year, monthIndex, 1);
  return { start: toISODate(d), end: toISODate(endOfMonth(d)) };
}

/* ----------------------------- Aggregation ----------------------------- */

export interface Totals {
  income: number;
  expense: number;
  net: number;
  count: number;
  incomeCount: number;
  expenseCount: number;
}

export function totals(txns: Transaction[]): Totals {
  let income = 0,
    expense = 0,
    incomeCount = 0,
    expenseCount = 0;
  for (const t of txns) {
    if (t.transaction_type === "income") {
      income += t.amount;
      incomeCount++;
    } else {
      expense += t.amount;
      expenseCount++;
    }
  }
  return { income, expense, net: income - expense, count: txns.length, incomeCount, expenseCount };
}

export interface CategoryAmount {
  id: string;
  name: string;
  color: string;
  icon: string;
  amount: number;
  count: number;
  share: number; // 0..100
}

export function byCategory(txns: Transaction[], type: TxType, cats: Map<string, Category>): CategoryAmount[] {
  const acc = new Map<string, CategoryAmount>();
  let total = 0;
  for (const t of txns) {
    if (t.transaction_type !== type) continue;
    const key = t.category_id ?? "uncategorised";
    const c = t.category_id ? cats.get(t.category_id) : undefined;
    const row =
      acc.get(key) ??
      ({
        id: key,
        name: c?.category_name ?? "Uncategorised",
        color: c?.color ?? "#94a3b8",
        icon: c?.icon ?? "tag",
        amount: 0,
        count: 0,
        share: 0,
      } satisfies CategoryAmount);
    row.amount += t.amount;
    row.count++;
    total += t.amount;
    acc.set(key, row);
  }
  return [...acc.values()]
    .map((r) => ({ ...r, share: total ? (r.amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** Collapse a long category list into top N + "Others" for donut charts. */
export function topWithOthers(rows: CategoryAmount[], n = 6): CategoryAmount[] {
  if (rows.length <= n + 1) return rows;
  const top = rows.slice(0, n);
  const rest = rows.slice(n);
  const amount = rest.reduce((s, r) => s + r.amount, 0);
  const share = rest.reduce((s, r) => s + r.share, 0);
  return [
    ...top,
    { id: "others", name: `Others (${rest.length})`, color: "#cbd5e1", icon: "more-horizontal", amount, count: rest.reduce((s, r) => s + r.count, 0), share },
  ];
}

export interface MonthPoint {
  month: string;
  monthIndex: number;
  income: number;
  expense: number;
  net: number;
}

export function monthlySeries(txns: Transaction[], year: number): MonthPoint[] {
  const rows: MonthPoint[] = MONTHS.map((m, i) => ({ month: m, monthIndex: i, income: 0, expense: 0, net: 0 }));
  const prefix = String(year);
  for (const t of txns) {
    if (!t.transaction_date.startsWith(prefix)) continue;
    const mi = Number(t.transaction_date.slice(5, 7)) - 1;
    if (t.transaction_type === "income") rows[mi].income += t.amount;
    else rows[mi].expense += t.amount;
  }
  rows.forEach((r) => (r.net = r.income - r.expense));
  return rows;
}

export interface DayPoint {
  day: string;
  date: string;
  income: number;
  expense: number;
  net: number;
}

export function dailySeries(txns: Transaction[], weekStart: Date): DayPoint[] {
  const days: DayPoint[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return { day: format(d, "EEE"), date: toISODate(d), income: 0, expense: 0, net: 0 };
  });
  const idx = new Map(days.map((d, i) => [d.date, i]));
  for (const t of txns) {
    const i = idx.get(t.transaction_date);
    if (i === undefined) continue;
    if (t.transaction_type === "income") days[i].income += t.amount;
    else days[i].expense += t.amount;
  }
  days.forEach((d) => (d.net = d.income - d.expense));
  return days;
}

export function daysInRange(r: DateRange, today: Date) {
  const s = parseISO(r.start);
  let e = parseISO(r.end);
  if (e > today) e = today;
  return Math.max(1, differenceInCalendarDays(e, s) + 1);
}

export { getDaysInMonth };

/* ------------------------- Financial health ------------------------- */

export interface Health {
  level: "good" | "watch" | "attention" | "none";
  label: string;
  ratio: number; // expense / income * 100
  message: string;
}

export function financialHealth(income: number, expense: number): Health {
  if (income === 0 && expense === 0)
    return { level: "none", label: "No data yet", ratio: 0, message: "Add a few transactions to see how the business is doing." };
  if (income === 0)
    return { level: "attention", label: "Needs attention", ratio: Infinity, message: "Money went out but none came in during this period." };
  const ratio = (expense / income) * 100;
  if (ratio <= 70)
    return { level: "good", label: "Looking healthy", ratio, message: `You keep about ₹${Math.round(100 - ratio)} of every ₹100 earned.` };
  if (ratio <= 100)
    return { level: "watch", label: "Keep an eye on costs", ratio, message: `Expenses use ₹${Math.round(ratio)} of every ₹100 earned. Margins are thin.` };
  return { level: "attention", label: "Spending more than earning", ratio, message: `Expenses are ${Math.round(ratio - 100)}% higher than income in this period.` };
}

/* ------------------------- Recurring schedules ------------------------- */

export function nextOccurrence(rule: RecurringRule, from: Date): Date {
  const start = parseISO(rule.start_date);
  const step = (n: number) =>
    rule.frequency === "weekly" ? addWeeks(start, n) : rule.frequency === "monthly" ? addMonths(start, n) : addYears(start, n);
  let n = 0;
  let d = start;
  while (d < from && n < 5000) d = step(++n);
  return d;
}

/** All due dates of a rule between from and to (inclusive). addMonths clamps 31st → month end. */
export function occurrences(rule: RecurringRule, from: string, to: string): string[] {
  const out: string[] = [];
  const start = parseISO(rule.start_date);
  const end = rule.end_date && rule.end_date < to ? rule.end_date : to;
  for (let n = 0; n < 5000; n++) {
    const d =
      rule.frequency === "weekly" ? addWeeks(start, n) : rule.frequency === "monthly" ? addMonths(start, n) : addYears(start, n);
    const iso = toISODate(d);
    if (iso > end) break;
    if (iso >= from) out.push(iso);
  }
  return out;
}

export interface ScheduledItem {
  rule: RecurringRule;
  dueDate: string;
  status: "paid" | "overdue" | "due";
  payment?: Transaction;
}

export function scheduleWindow(rules: RecurringRule[], txns: Transaction[], from: string, to: string, today: string): ScheduledItem[] {
  const paid = new Map<string, Transaction>();
  for (const t of txns) if (t.recurring_id && t.recurring_date) paid.set(`${t.recurring_id}|${t.recurring_date}`, t);
  const items: ScheduledItem[] = [];
  for (const rule of rules) {
    if (!rule.is_active) continue;
    for (const d of occurrences(rule, from, to)) {
      const p = paid.get(`${rule.id}|${d}`);
      items.push({ rule, dueDate: d, payment: p, status: p ? "paid" : d < today ? "overdue" : "due" });
    }
  }
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
