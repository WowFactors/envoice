import type { SupabaseClient } from "@supabase/supabase-js";
import type { Repository } from "./repository";
import type { Category, Profile, RecurringRule, Transaction } from "../types";

const PAGE = 1000;

function fail(error: { message: string; code?: string } | null): never | void {
  if (!error) return;
  if (error.code === "23505") throw new Error("This record already exists (duplicate).");
  throw new Error(error.message);
}

function normTx(t: Transaction): Transaction {
  return { ...t, amount: Number(t.amount) };
}
function normRule(r: RecurringRule): RecurringRule {
  return { ...r, amount: Number(r.amount) };
}

/** Supabase-backed repository. Row Level Security scopes every query to the signed-in user. */
export class SupabaseRepository implements Repository {
  mode = "supabase" as const;
  constructor(
    private sb: SupabaseClient,
    private userId: string,
    private email: string,
  ) {}

  private async all<T>(table: string, order: string): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.sb
        .from(table)
        .select("*")
        .order(order, { ascending: true })
        .range(from, from + PAGE - 1);
      fail(error);
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < PAGE) break;
    }
    return out;
  }

  async load() {
    const [profileRes, categories, transactions, recurring] = await Promise.all([
      this.sb.from("users").select("name,email,business_name").eq("id", this.userId).maybeSingle(),
      this.all<Category>("categories", "created_at"),
      this.all<Transaction>("transactions", "transaction_date"),
      this.all<RecurringRule>("recurring_expenses", "created_at"),
    ]);
    fail(profileRes.error);
    let profile = profileRes.data as Profile | null;
    if (!profile) {
      // Profile row is normally created by the auth trigger; create it if missing.
      const ins = await this.sb
        .from("users")
        .upsert({ id: this.userId, email: this.email, name: "", business_name: "My Business" })
        .select("name,email,business_name")
        .single();
      fail(ins.error);
      profile = ins.data as Profile;
    }
    return {
      profile,
      categories,
      transactions: transactions.map(normTx),
      recurring: recurring.map(normRule),
    };
  }

  async insertTransactions(rows: Parameters<Repository["insertTransactions"]>[0]) {
    const out: Transaction[] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await this.sb
        .from("transactions")
        .insert(rows.slice(i, i + 500).map((r) => ({ ...r, user_id: this.userId })))
        .select();
      fail(error);
      out.push(...((data ?? []) as Transaction[]).map(normTx));
    }
    return out;
  }

  async updateTransaction(id: string, patch: Parameters<Repository["updateTransaction"]>[1]) {
    const { data, error } = await this.sb.from("transactions").update(patch).eq("id", id).select().single();
    fail(error);
    return normTx(data as Transaction);
  }

  async deleteTransactions(ids: string[]) {
    const { error } = await this.sb.from("transactions").delete().in("id", ids);
    fail(error);
  }

  async insertCategories(rows: Parameters<Repository["insertCategories"]>[0]) {
    const { data, error } = await this.sb
      .from("categories")
      .insert(rows.map((r) => ({ ...r, user_id: this.userId })))
      .select();
    fail(error);
    return (data ?? []) as Category[];
  }

  async updateCategory(id: string, patch: Parameters<Repository["updateCategory"]>[1]) {
    const { data, error } = await this.sb.from("categories").update(patch).eq("id", id).select().single();
    fail(error);
    return data as Category;
  }

  async deleteCategory(id: string, reassignTo: string | null) {
    const { error } = await this.sb.rpc("delete_category_with_reassign", {
      p_category: id,
      p_target: reassignTo,
    });
    fail(error);
  }

  async insertRecurring(rows: Parameters<Repository["insertRecurring"]>[0]) {
    const { data, error } = await this.sb
      .from("recurring_expenses")
      .insert(rows.map((r) => ({ ...r, user_id: this.userId })))
      .select();
    fail(error);
    return ((data ?? []) as RecurringRule[]).map(normRule);
  }

  async updateRecurring(id: string, patch: Parameters<Repository["updateRecurring"]>[1]) {
    const { data, error } = await this.sb.from("recurring_expenses").update(patch).eq("id", id).select().single();
    fail(error);
    return normRule(data as RecurringRule);
  }

  async deleteRecurring(id: string) {
    const { error } = await this.sb.from("recurring_expenses").delete().eq("id", id);
    fail(error);
  }

  async updateProfile(patch: Partial<Profile>) {
    const { email: _ignored, ...rest } = patch;
    void _ignored;
    const { data, error } = await this.sb
      .from("users")
      .update(rest)
      .eq("id", this.userId)
      .select("name,email,business_name")
      .single();
    fail(error);
    return data as Profile;
  }

  async removeDemoData() {
    const a = await this.sb.from("transactions").delete().eq("is_demo", true);
    fail(a.error);
    const b = await this.sb.from("recurring_expenses").delete().eq("is_demo", true);
    fail(b.error);
  }
}
