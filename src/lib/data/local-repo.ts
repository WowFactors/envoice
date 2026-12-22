import type { Repository } from "./repository";
import type { DataSnapshot, Transaction } from "../types";
import { uid } from "../utils";

const KEY = "envoice:data:v1";

function now() {
  return new Date().toISOString();
}

/** Browser-only storage used when Supabase is not configured (demo / offline mode). */
export class LocalRepository implements Repository {
  mode = "local" as const;
  private data: DataSnapshot | null = null;

  private read(): DataSnapshot {
    if (this.data) return this.data;
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    this.data = raw
      ? (JSON.parse(raw) as DataSnapshot)
      : {
          profile: { name: "Business Owner", email: "owner@example.com", business_name: "My Business" },
          categories: [],
          transactions: [],
          recurring: [],
        };
    return this.data;
  }

  private write() {
    window.localStorage.setItem(KEY, JSON.stringify(this.data));
  }

  async load() {
    const d = this.read();
    return structuredClone(d);
  }

  async insertTransactions(rows: Parameters<Repository["insertTransactions"]>[0]) {
    const d = this.read();
    for (const r of rows) {
      if (
        r.recurring_id &&
        d.transactions.some((t) => t.recurring_id === r.recurring_id && t.recurring_date === r.recurring_date)
      ) {
        throw new Error("This scheduled payment has already been recorded.");
      }
    }
    const created: Transaction[] = rows.map((r) => ({ ...r, id: uid(), created_at: now(), updated_at: now() }));
    d.transactions.push(...created);
    this.write();
    return structuredClone(created);
  }

  async updateTransaction(id: string, patch: Parameters<Repository["updateTransaction"]>[1]) {
    const d = this.read();
    const t = d.transactions.find((x) => x.id === id);
    if (!t) throw new Error("Transaction not found");
    Object.assign(t, patch, { updated_at: now() });
    this.write();
    return structuredClone(t);
  }

  async deleteTransactions(ids: string[]) {
    const d = this.read();
    const s = new Set(ids);
    d.transactions = d.transactions.filter((t) => !s.has(t.id));
    this.write();
  }

  async insertCategories(rows: Parameters<Repository["insertCategories"]>[0]) {
    const d = this.read();
    for (const r of rows) {
      if (
        d.categories.some(
          (c) =>
            c.category_type === r.category_type &&
            c.category_name.trim().toLowerCase() === r.category_name.trim().toLowerCase(),
        )
      )
        throw new Error(`A category named "${r.category_name}" already exists.`);
    }
    const created = rows.map((r) => ({ ...r, id: uid(), created_at: now() }));
    d.categories.push(...created);
    this.write();
    return structuredClone(created);
  }

  async updateCategory(id: string, patch: Parameters<Repository["updateCategory"]>[1]) {
    const d = this.read();
    const c = d.categories.find((x) => x.id === id);
    if (!c) throw new Error("Category not found");
    if (
      patch.category_name &&
      d.categories.some(
        (o) =>
          o.id !== id &&
          o.category_type === c.category_type &&
          o.category_name.trim().toLowerCase() === patch.category_name!.trim().toLowerCase(),
      )
    )
      throw new Error(`A category named "${patch.category_name}" already exists.`);
    Object.assign(c, patch);
    this.write();
    return structuredClone(c);
  }

  async deleteCategory(id: string, reassignTo: string | null) {
    const d = this.read();
    const inUse = d.transactions.some((t) => t.category_id === id);
    if (inUse && !reassignTo) throw new Error("Category has transactions – choose a category to move them to.");
    if (reassignTo) {
      d.transactions.forEach((t) => t.category_id === id && (t.category_id = reassignTo));
      d.recurring.forEach((r) => r.category_id === id && (r.category_id = reassignTo));
    } else {
      d.recurring.forEach((r) => r.category_id === id && (r.category_id = null));
    }
    d.categories = d.categories.filter((c) => c.id !== id);
    this.write();
  }

  async insertRecurring(rows: Parameters<Repository["insertRecurring"]>[0]) {
    const d = this.read();
    const created = rows.map((r) => ({ ...r, id: uid(), created_at: now() }));
    d.recurring.push(...created);
    this.write();
    return structuredClone(created);
  }

  async updateRecurring(id: string, patch: Parameters<Repository["updateRecurring"]>[1]) {
    const d = this.read();
    const r = d.recurring.find((x) => x.id === id);
    if (!r) throw new Error("Schedule not found");
    Object.assign(r, patch);
    this.write();
    return structuredClone(r);
  }

  async deleteRecurring(id: string) {
    const d = this.read();
    d.recurring = d.recurring.filter((r) => r.id !== id);
    d.transactions.forEach((t) => t.recurring_id === id && (t.recurring_id = null));
    this.write();
  }

  async updateProfile(patch: Parameters<Repository["updateProfile"]>[0]) {
    const d = this.read();
    Object.assign(d.profile, patch);
    this.write();
    return structuredClone(d.profile);
  }

  async removeDemoData() {
    const d = this.read();
    d.transactions = d.transactions.filter((t) => !t.is_demo);
    const demoRules = new Set(d.recurring.filter((r) => r.is_demo).map((r) => r.id));
    d.recurring = d.recurring.filter((r) => !r.is_demo);
    d.transactions.forEach((t) => t.recurring_id && demoRules.has(t.recurring_id) && (t.recurring_id = null));
    this.write();
  }

  async reset() {
    window.localStorage.removeItem(KEY);
    this.data = null;
  }
}
