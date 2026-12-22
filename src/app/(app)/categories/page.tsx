"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/store";
import type { Category, TxType } from "@/lib/types";
import { COLOR_SWATCHES, EXPENSE_GROUP_NAMES } from "@/lib/defaults";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CategoryIcon, ICON_NAMES, ICONS } from "@/components/category-icon";

export default function CategoriesPage() {
  const { categories, transactions, recurring, updateCategory } = useFinance();
  const [tab, setTab] = useState<TxType>("expense");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const usage = useMemo(() => {
    const m = new Map<string, { count: number; amount: number }>();
    for (const t of transactions) {
      if (!t.category_id) continue;
      const u = m.get(t.category_id) ?? { count: 0, amount: 0 };
      u.count++;
      u.amount += t.amount;
      m.set(t.category_id, u);
    }
    return m;
  }, [transactions]);

  const groups = useMemo(() => {
    const list = categories.filter((c) => c.category_type === tab);
    const g = new Map<string, Category[]>();
    for (const c of list) {
      const k = c.category_group ?? (tab === "income" ? "Income sources" : "Custom");
      g.set(k, [...(g.get(k) ?? []), c]);
    }
    return [...g.entries()];
  }, [categories, tab]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Organise where money comes from and where it goes. Disabled categories are hidden from forms but keep their history."
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus /> New {tab} category
          </Button>
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "expense", label: `Expense (${categories.filter((c) => c.category_type === "expense").length})` },
          { value: "income", label: `Income (${categories.filter((c) => c.category_type === "income").length})` },
        ]}
      />

      <div className="space-y-5">
        {groups.map(([group, list]) => (
          <Card key={group} className="overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</div>
            <ul className="divide-y divide-slate-100">
              {list.map((c) => {
                const u = usage.get(c.id);
                return (
                  <li key={c.id} className={cn("flex flex-wrap items-center gap-3 px-5 py-3", !c.is_active && "opacity-60")}>
                    <CategoryIcon icon={c.icon} color={c.color} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate text-sm font-medium text-slate-900">
                        {c.category_name}
                        {c.is_default && <Badge className="hidden sm:inline-flex">Default</Badge>}
                        {!c.is_active && <Badge tone="amber">Disabled</Badge>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {u ? `${u.count} transaction${u.count > 1 ? "s" : ""} · ${formatINR(u.amount)}` : "Not used yet"}
                      </p>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-500">
                      <Toggle
                        checked={c.is_active}
                        onChange={async (v) => {
                          try {
                            await updateCategory(c.id, { is_active: v });
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Could not update");
                          }
                        }}
                        label={`${c.is_active ? "Disable" : "Enable"} ${c.category_name}`}
                      />
                      <span className="hidden sm:inline">{c.is_active ? "Enabled" : "Disabled"}</span>
                    </label>
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditing(c)} aria-label={`Edit ${c.category_name}`}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" className="hover:bg-red-50 hover:text-red-600" onClick={() => setDeleting(c)} aria-label={`Delete ${c.category_name}`}>
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>

      <CategoryDialog key={editing === "new" ? `new-${tab}` : editing?.id ?? "none"} target={editing} type={tab} onClose={() => setEditing(null)} />
      {deleting && (
        <DeleteCategory
          category={deleting}
          usedBy={usage.get(deleting.id)?.count ?? 0}
          schedules={recurring.filter((r) => r.category_id === deleting.id).length}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors", checked ? "bg-emerald-500" : "bg-slate-300")}
    >
      <span className={cn("absolute left-0 top-0.5 size-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

function CategoryDialog({ target, type, onClose }: { target: Category | "new" | null; type: TxType; onClose: () => void }) {
  const { addCategory, updateCategory } = useFinance();
  const existing = target && target !== "new" ? target : null;
  const kind = existing?.category_type ?? type;
  const [name, setName] = useState(existing?.category_name ?? "");
  const [group, setGroup] = useState(existing?.category_group ?? (kind === "expense" ? "Custom" : ""));
  const [icon, setIcon] = useState(existing?.icon ?? "tag");
  const [color, setColor] = useState(existing?.color ?? (kind === "income" ? "#059669" : "#f97316"));
  const [active, setActive] = useState(existing?.is_active ?? true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setErr("Give the category a name.");
    setBusy(true);
    try {
      const payload = {
        category_name: name.trim(),
        category_group: kind === "expense" ? group || "Custom" : null,
        icon,
        color,
        is_active: active,
      };
      if (existing) await updateCategory(existing.id, payload);
      else await addCategory({ ...payload, category_type: kind, is_default: false });
      toast.success(existing ? "Category updated" : "Category created");
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={existing ? "Edit category" : `New ${kind} category`}>
        <form onSubmit={save} className="space-y-4" noValidate>
          <div className="flex items-end gap-3">
            <CategoryIcon icon={icon} color={color} size="lg" />
            <div className="flex-1">
              <Label htmlFor="cat-name">Name</Label>
              <Input id="cat-name" value={name} maxLength={60} aria-invalid={!!err} onChange={(e) => (setName(e.target.value), setErr(""))} placeholder="e.g. Photography Services" />
            </div>
          </div>
          <FieldError>{err}</FieldError>
          {kind === "expense" && (
            <div>
              <Label htmlFor="cat-group">Group</Label>
              <Select id="cat-group" value={group} onChange={(e) => setGroup(e.target.value)}>
                {[...EXPENSE_GROUP_NAMES, "Custom"].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label>Icon</Label>
            <div className="grid max-h-40 grid-cols-9 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-12">
              {ICON_NAMES.map((n) => {
                const I = ICONS[n];
                return (
                  <button
                    key={n}
                    type="button"
                    title={n}
                    aria-label={n}
                    aria-pressed={icon === n}
                    onClick={() => setIcon(n)}
                    className={cn("flex aspect-square cursor-pointer items-center justify-center rounded-md text-slate-600 hover:bg-slate-100", icon === n && "bg-slate-900 text-white hover:bg-slate-900")}
                  >
                    <I className="size-4" />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <Label>Colour</Label>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cn("size-7 cursor-pointer rounded-full ring-offset-2", color === c && "ring-2 ring-slate-900")}
                  style={{ background: c }}
                />
              ))}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Custom colour" />
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm text-slate-700">
            <Toggle checked={active} onChange={setActive} label="Enabled" />
            Enabled – show this category in income/expense forms
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              {existing ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteCategory({ category, usedBy, schedules, onClose }: { category: Category; usedBy: number; schedules: number; onClose: () => void }) {
  const { categories, deleteCategory } = useFinance();
  const targets = categories.filter((c) => c.category_type === category.category_type && c.id !== category.id);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);

  if (usedBy === 0)
    return (
      <ConfirmDialog
        open
        onOpenChange={(o) => !o && onClose()}
        title={`Delete “${category.category_name}”?`}
        description={
          schedules
            ? `No transactions use this category. ${schedules} recurring schedule(s) will become uncategorised.`
            : "No transactions use this category, so it can be removed safely."
        }
        confirmLabel="Delete category"
        onConfirm={async () => {
          try {
            await deleteCategory(category.id, null);
            toast.success("Category deleted");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : String(e));
            throw e;
          }
        }}
      />
    );

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        title={`Move transactions before deleting`}
        description={`“${category.category_name}” is used by ${usedBy} transaction${usedBy > 1 ? "s" : ""}. Choose where to move them so your reports stay accurate.`}
      >
        <Label htmlFor="reassign">Move to category</Label>
        <Select id="reassign" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Select a category…</option>
          {targets.map((c) => (
            <option key={c.id} value={c.id}>
              {c.category_name}
            </option>
          ))}
        </Select>
        <p className="mt-3 text-xs text-slate-500">Tip: if you just want to stop using it, disable the category instead – its history stays intact.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!target}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await deleteCategory(category.id, target);
                toast.success(`Moved ${usedBy} transaction(s) and deleted category`);
                onClose();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : String(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Move & delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
