"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactINR, formatINR } from "@/lib/format";
import type { CategoryAmount } from "@/lib/analytics";
import { CategoryIcon } from "@/components/category-icon";

export const C = {
  income: "#10b981",
  expense: "#fb7185",
  profit: "#2563eb",
  grid: "#eef0f3",
  axis: "#94a3b8",
};

const axisProps = {
  tick: { fill: C.axis, fontSize: 12 },
  axisLine: false,
  tickLine: false,
} as const;

type TipEntry = { name?: string | number; value?: number | string; color?: string; dataKey?: string | number };

function Tip({ active, payload, label }: { active?: boolean; payload?: TipEntry[]; label?: string | number }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-44 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1.5 font-semibold text-slate-900">{label}</p>}
      {payload.map((p) => (
        <div key={String(p.dataKey ?? p.name)} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="tabular font-semibold text-slate-900">{formatINR(Number(p.value))}</span>
        </div>
      ))}
    </div>
  );
}

/** Grouped Income vs Expense bars; `highlight` index is drawn at full strength. */
export function IncomeExpenseBars<T extends { income: number; expense: number }>({
  data,
  xKey,
  highlight,
  height = 300,
}: {
  data: T[];
  xKey: keyof T & string;
  highlight?: number;
  height?: number;
}) {
  const dim = (i: number) => (highlight === undefined || highlight === i ? 1 : 0.45);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={3} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis
          dataKey={xKey as never}
          {...axisProps}
          tick={({ x, y, payload, index }) => (
            <text
              x={x}
              y={Number(y) + 12}
              textAnchor="middle"
              fontSize={12}
              fontWeight={index === highlight ? 700 : 400}
              fill={index === highlight ? "#0f172a" : C.axis}
            >
              {payload.value}
            </text>
          )}
          interval={0}
        />
        <YAxis {...axisProps} width={56} tickFormatter={formatCompactINR} />
        <Tooltip content={<Tip />} cursor={{ fill: "#f1f5f9" }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Bar dataKey="income" name="Income" fill={C.income} radius={[4, 4, 0, 0]} maxBarSize={22}>
          {data.map((_, i) => (
            <Cell key={i} fillOpacity={dim(i)} />
          ))}
        </Bar>
        <Bar dataKey="expense" name="Expenses" fill={C.expense} radius={[4, 4, 0, 0]} maxBarSize={22}>
          {data.map((_, i) => (
            <Cell key={i} fillOpacity={dim(i)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutWithLegend({ rows, total, centerLabel }: { rows: CategoryAmount[]; total: number; centerLabel: string }) {
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="amount" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={1.5} stroke="none" isAnimationActive={false}>
              {rows.map((r) => (
                <Cell key={r.id} fill={r.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.[0] ? (
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                    <p className="font-semibold text-slate-900">{payload[0].name}</p>
                    <p className="tabular text-slate-600">
                      {formatINR(Number(payload[0].value))} · {(payload[0].payload as CategoryAmount).share.toFixed(1)}%
                    </p>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-slate-500">{centerLabel}</span>
          <span className="tabular text-base font-semibold text-slate-900">{formatCompactINR(total)}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate text-slate-700" title={r.name}>
              {r.name}
            </span>
            <span className="tabular text-xs text-slate-400">{r.share.toFixed(0)}%</span>
            <span className="tabular w-24 text-right font-medium text-slate-900">{formatINR(r.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProfitTrend<T extends { net: number }>({ data, xKey, height = 260 }: { data: T[]; xKey: keyof T & string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.profit} stopOpacity={0.18} />
            <stop offset="100%" stopColor={C.profit} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey={xKey as never} {...axisProps} interval={0} />
        <YAxis {...axisProps} width={56} tickFormatter={formatCompactINR} />
        <ReferenceLine y={0} stroke="#cbd5e1" />
        <Tooltip content={<Tip />} />
        <Area type="monotone" dataKey="net" name="Net profit" stroke={C.profit} strokeWidth={2} fill="url(#netFill)" dot={{ r: 3, fill: C.profit }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GrowthLines<T>({ data, xKey, height = 260 }: { data: T[]; xKey: keyof T & string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey={xKey as never} {...axisProps} interval={0} />
        <YAxis {...axisProps} width={56} tickFormatter={formatCompactINR} />
        <Tooltip content={<Tip />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Line type="monotone" dataKey="income" name="Income" stroke={C.income} strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="expense" name="Expenses" stroke={C.expense} strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Horizontal ranked bars for top categories. */
export function RankedList({ rows, tone, limit = 5 }: { rows: CategoryAmount[]; tone: "income" | "expense"; limit?: number }) {
  const max = rows[0]?.amount || 1;
  return (
    <ul className="space-y-3.5">
      {rows.slice(0, limit).map((r, i) => (
        <li key={r.id} className="flex items-center gap-3">
          <span className="w-4 text-xs font-semibold text-slate-400">{i + 1}</span>
          <CategoryIcon icon={r.icon} color={r.color} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-slate-800" title={r.name}>
                {r.name}
              </span>
              <span className="tabular shrink-0 text-sm font-semibold text-slate-900">{formatINR(r.amount)}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
              <div
                className="h-full rounded-full"
                style={{ width: `${(r.amount / max) * 100}%`, background: tone === "income" ? C.income : C.expense }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
