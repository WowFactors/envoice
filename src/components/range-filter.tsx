"use client";

import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { useFinance } from "@/lib/store";
import { RANGE_LABELS, resolveRange, type RangePreset } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { Select, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function useActiveRange() {
  const { rangePreset, customRange, today } = useFinance();
  return resolveRange(rangePreset, today, customRange ?? undefined);
}

export function RangeFilter() {
  const { rangePreset, setRangePreset, setCustomRange } = useFinance();
  const range = useActiveRange();
  const [draft, setDraft] = useState(range);
  const [editing, setEditing] = useState(false);
  const valid = draft.start && draft.end && draft.start <= draft.end;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Date range"
        value={rangePreset}
        onChange={(e) => {
          const p = e.target.value as RangePreset;
          if (p === "custom") {
            setDraft(range);
            setEditing(true);
          } else setEditing(false);
          setRangePreset(p);
        }}
        className="w-40"
      >
        {(Object.keys(RANGE_LABELS) as RangePreset[]).map((k) => (
          <option key={k} value={k}>
            {RANGE_LABELS[k]}
          </option>
        ))}
      </Select>
      {rangePreset === "custom" && editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="From" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} className="w-[150px]" />
          <span className="text-sm text-slate-400">to</span>
          <Input type="date" aria-label="To" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} className="w-[150px]" />
          <Button
            size="sm"
            disabled={!valid}
            onClick={() => {
              setCustomRange(draft);
              setEditing(false);
            }}
          >
            Apply
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (rangePreset !== "custom") return;
            setDraft(range);
            setEditing(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200"
        >
          <CalendarRange className="size-3.5" />
          {formatDate(range.start)} – {formatDate(range.end)}
        </button>
      )}
    </div>
  );
}
