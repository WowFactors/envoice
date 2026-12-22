"use client";

import { useState } from "react";
import { Pencil, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import { formatDate, formatINR } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CategoryIcon } from "@/components/category-icon";
import { Amount } from "@/components/amount";

export function TransactionTable({ rows }: { rows: Transaction[] }) {
  const { categoryMap, openEditor, deleteTransaction } = useFinance();
  const [toDelete, setToDelete] = useState<Transaction | null>(null);

  const edit = (t: Transaction) => openEditor({ type: t.transaction_type, transaction: t });

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-3 py-3 font-medium">Description</th>
              <th className="px-3 py-3 font-medium">Category</th>
              <th className="px-3 py-3 font-medium">Type</th>
              <th className="px-3 py-3 font-medium">Payment</th>
              <th className="px-3 py-3 text-right font-medium">Amount</th>
              <th className="no-print px-5 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const c = t.category_id ? categoryMap.get(t.category_id) : undefined;
              return (
                <tr key={t.id} className="group border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                  <td className="tabular whitespace-nowrap px-5 py-3 text-slate-600">{formatDate(t.transaction_date)}</td>
                  <td className="max-w-[280px] px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-slate-900" title={t.title}>
                        {t.title}
                      </span>
                      {t.recurring_id && <Repeat className="size-3.5 shrink-0 text-slate-400" aria-label="Scheduled payment" />}
                    </div>
                    {t.notes && <p className="truncate text-xs text-slate-500">{t.notes}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <CategoryIcon icon={c?.icon} color={c?.color} size="sm" />
                      <span className="max-w-[180px] truncate text-slate-700">{c?.category_name ?? "Uncategorised"}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={t.transaction_type}>{t.transaction_type === "income" ? "Income" : "Expense"}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">{t.payment_mode}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <Amount value={t.amount} type={t.transaction_type} />
                  </td>
                  <td className="no-print whitespace-nowrap px-5 py-3 text-right">
                    <Button variant="ghost" size="icon-sm" onClick={() => edit(t)} aria-label={`Edit ${t.title}`} title="Edit">
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="hover:bg-red-50 hover:text-red-600"
                      onClick={() => setToDelete(t)}
                      aria-label={`Delete ${t.title}`}
                      title="Delete"
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {rows.map((t) => {
          const c = t.category_id ? categoryMap.get(t.category_id) : undefined;
          return (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <CategoryIcon icon={c?.icon} color={c?.color} />
              <button className="min-w-0 flex-1 text-left" onClick={() => edit(t)}>
                <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                <p className="truncate text-xs text-slate-500">
                  {formatDate(t.transaction_date)} · {c?.category_name ?? "Uncategorised"} · {t.payment_mode}
                </p>
              </button>
              <div className="flex flex-col items-end gap-1">
                <Amount value={t.amount} type={t.transaction_type} className="text-sm" />
                <button className="no-print text-xs text-slate-400 hover:text-red-600" onClick={() => setToDelete(t)}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this transaction?"
        description={
          toDelete
            ? `“${toDelete.title}” for ${formatINR(toDelete.amount)} on ${formatDate(toDelete.transaction_date)} will be permanently removed and all totals will update. This can't be undone.`
            : ""
        }
        confirmLabel="Delete transaction"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await deleteTransaction(toDelete.id);
            toast.success("Transaction deleted");
          } catch (e) {
            toast.error("Could not delete", { description: e instanceof Error ? e.message : String(e) });
            throw e;
          }
        }}
      />
    </>
  );
}
