"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useFinance } from "@/lib/store";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionForm } from "@/components/forms/transaction-form";
import { Amount } from "@/components/amount";

export default function Page() {
  const { transactions, categoryMap } = useFinance();
  const recent = useMemo(
    () =>
      transactions
        .filter((t) => t.transaction_type === "expense")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 6),
    [transactions],
  );
  return (
    <div>
      <PageHeader
        title="Add Expense"
        description="Record money spent. Tap a quick-select category to fill it in fast."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/income/new">Add income instead</Link>
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardContent className="sm:p-6">
            <TransactionForm type="expense" />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader className="pb-1">
            <CardTitle>Recently added</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            {recent.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing yet – your entries will appear here.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{t.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {formatDate(t.transaction_date)} · {(t.category_id && categoryMap.get(t.category_id)?.category_name) || "Uncategorised"}
                      </p>
                    </div>
                    <Amount value={t.amount} type={t.transaction_type} className="text-sm" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
