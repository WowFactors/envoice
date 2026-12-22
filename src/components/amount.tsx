import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TxType } from "@/lib/types";

export function Amount({ value, type, className }: { value: number; type: TxType; className?: string }) {
  return (
    <span className={cn("tabular font-semibold", type === "income" ? "text-emerald-600" : "text-rose-600", className)}>
      {type === "income" ? "+" : "−"}
      {formatINR(value)}
    </span>
  );
}
