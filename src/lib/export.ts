import type { Category, Transaction } from "./types";
import type { CategoryAmount, MonthPoint, Totals } from "./analytics";
import { formatDate, formatRs } from "./format";
import { profitMargin } from "./utils";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  // Guard against spreadsheet formula injection and escape quotes.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(rows: unknown[][]) {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function downloadCSV(rows: unknown[][], filename: string) {
  download(new Blob(["\uFEFF" + toCSV(rows)], { type: "text/csv;charset=utf-8" }), filename);
}

export function exportTransactionsCSV(
  txns: Transaction[],
  categories: Map<string, Category>,
  meta: { businessName: string; period: string },
  filename = "transactions.csv",
) {
  const t = txns.reduce(
    (a, x) => (x.transaction_type === "income" ? { ...a, i: a.i + x.amount } : { ...a, e: a.e + x.amount }),
    { i: 0, e: 0 },
  );
  const rows: unknown[][] = [
    [meta.businessName],
    ["Period", meta.period],
    ["Total income", t.i.toFixed(2)],
    ["Total expenses", t.e.toFixed(2)],
    ["Net profit", (t.i - t.e).toFixed(2)],
    [],
    ["Date", "Type", "Description", "Category", "Payment Mode", "Amount (INR)", "Notes"],
    ...txns.map((x) => [
      formatDate(x.transaction_date),
      x.transaction_type === "income" ? "Income" : "Expense",
      x.title,
      (x.category_id && categories.get(x.category_id)?.category_name) || "Uncategorised",
      x.payment_mode,
      x.amount.toFixed(2),
      x.notes ?? "",
    ]),
  ];
  downloadCSV(rows, filename);
}

interface ReportInput {
  businessName: string;
  title: string;
  period: string;
  totals: Totals;
  income: CategoryAmount[];
  expense: CategoryAmount[];
  previous?: { label: string; totals: Totals };
  months?: MonthPoint[];
  filename: string;
}

/** PDF report (built-in PDF fonts lack the ₹ glyph, so amounts use "Rs."). */
export async function exportReportPDF(r: ReportInput) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  let y = 48;

  doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(15, 23, 42).text(r.businessName, M, y);
  y += 20;
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(71, 85, 105).text(`${r.title}  ·  ${r.period}`, M, y);
  doc.setFontSize(9).text(`Generated ${formatDate(new Date())} with Envoice`, W - M, 48, { align: "right" });
  y += 22;

  const t = r.totals;
  const margin = profitMargin(t.income, t.expense);
  const summary: [string, string][] = [
    ["Total income", formatRs(t.income)],
    ["Total expenses", formatRs(t.expense)],
    [t.net >= 0 ? "Net profit" : "Net loss", formatRs(t.net)],
    ["Profit margin", `${margin.toFixed(1)}%`],
    ["Income transactions", String(t.incomeCount)],
    ["Expense transactions", String(t.expenseCount)],
  ];
  if (r.previous) {
    const p = r.previous.totals;
    summary.push([`${r.previous.label} – income / expenses / net`, `${formatRs(p.income)} / ${formatRs(p.expense)} / ${formatRs(p.net)}`]);
  }
  autoTable(doc, {
    startY: y,
    head: [["Summary", ""]],
    body: summary,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 6 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
    margin: { left: M, right: M },
  });

  const section = (title: string, rows: CategoryAmount[], color: [number, number, number]) => {
    const total = rows.reduce((s, x) => s + x.amount, 0);
    autoTable(doc, {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      startY: (doc as any).lastAutoTable.finalY + 22,
      head: [[title, "Entries", "Share", "Amount"]],
      body: rows.length
        ? rows.map((x) => [x.name, String(x.count), `${x.share.toFixed(1)}%`, formatRs(x.amount)])
        : [["No entries", "", "", ""]],
      foot: [["Total", "", "", formatRs(total)]],
      theme: "striped",
      styles: { fontSize: 9.5, cellPadding: 5 },
      headStyles: { fillColor: color },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
      margin: { left: M, right: M },
    });
  };
  section("Income by category", r.income, [5, 150, 105]);
  section("Expenses by category", r.expense, [225, 29, 72]);

  if (r.months) {
    autoTable(doc, {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      startY: (doc as any).lastAutoTable.finalY + 22,
      head: [["Month", "Income", "Expenses", "Net", "Margin"]],
      body: r.months.map((m) => [m.month, formatRs(m.income), formatRs(m.expense), formatRs(m.net), `${profitMargin(m.income, m.expense).toFixed(1)}%`]),
      theme: "striped",
      styles: { fontSize: 9.5, cellPadding: 5 },
      headStyles: { fillColor: [37, 99, 235] },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
      margin: { left: M, right: M },
    });
  }

  doc.save(r.filename);
}
