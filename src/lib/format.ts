import { format, parseISO } from "date-fns";

const inr0 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const inr2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** ₹1,00,000 – drops paise when the amount is a whole number. */
export function formatINR(value: number, opts: { decimals?: boolean } = {}) {
  const v = Number.isFinite(value) ? value : 0;
  if (opts.decimals || !Number.isInteger(Math.round(v * 100) / 100)) return inr2.format(v);
  return inr0.format(v);
}

/** Plain Indian-grouped number, e.g. "Rs. 1,00,000" for PDFs (built-in PDF fonts lack ₹). */
export function formatRs(value: number) {
  return "Rs. " + num.format(Math.round(value * 100) / 100);
}

/** Compact axis labels: ₹50K, ₹1.2L, ₹3.4Cr */
export function formatCompactINR(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
}
function trim(n: number) {
  return n.toFixed(1).replace(/\.0$/, "");
}

/** DD/MM/YYYY */
export function formatDate(iso: string | Date) {
  const d = typeof iso === "string" ? parseISO(iso) : iso;
  return format(d, "dd/MM/yyyy");
}

export function formatPercent(value: number, digits = 1) {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

/** YYYY-MM-DD in local time */
export function toISODate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
