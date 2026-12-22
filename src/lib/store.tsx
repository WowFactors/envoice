"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type {
  Category,
  CategoryInput,
  DataSnapshot,
  Profile,
  RecurringInput,
  RecurringRule,
  Transaction,
  TransactionInput,
  TxType,
} from "./types";
import type { Repository } from "./data/repository";
import { LocalRepository } from "./data/local-repo";
import { SupabaseRepository } from "./data/supabase-repo";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { defaultCategories } from "./defaults";
import { demoPlan } from "./demo";
import type { DateRange, RangePreset } from "./analytics";

type Status = "loading" | "ready" | "signed_out" | "error";

export interface EditorState {
  open: boolean;
  type: TxType;
  transaction?: Transaction; // editing
  preset?: Partial<TransactionInput>; // e.g. paying a scheduled expense
}

interface FinanceContext {
  status: Status;
  error: string | null;
  mode: "local" | "supabase";
  today: Date;
  profile: Profile;
  categories: Category[];
  categoryMap: Map<string, Category>;
  transactions: Transaction[];
  recurring: RecurringRule[];
  hasDemoData: boolean;

  // global filters
  rangePreset: RangePreset;
  setRangePreset: (p: RangePreset) => void;
  customRange: DateRange | null;
  setCustomRange: (r: DateRange) => void;
  year: number;
  setYear: (y: number) => void;

  // transaction editor (Quick Add / Edit dialog)
  editor: EditorState;
  openEditor: (s: Omit<EditorState, "open">) => void;
  closeEditor: () => void;

  addTransaction: (t: TransactionInput) => Promise<Transaction>;
  updateTransaction: (id: string, patch: Partial<TransactionInput>) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  addCategory: (c: CategoryInput) => Promise<Category>;
  updateCategory: (id: string, patch: Partial<CategoryInput>) => Promise<void>;
  deleteCategory: (id: string, reassignTo: string | null) => Promise<void>;
  addRecurring: (r: RecurringInput) => Promise<void>;
  updateRecurring: (id: string, patch: Partial<RecurringInput>) => Promise<void>;
  deleteRecurring: (id: string) => Promise<void>;
  updateProfile: (p: Partial<Profile>) => Promise<void>;
  loadDemoData: () => Promise<number>;
  removeDemoData: () => Promise<void>;
  resetLocal: () => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<FinanceContext | null>(null);

const EMPTY: DataSnapshot = {
  profile: { name: "", email: "", business_name: "My Business" },
  categories: [],
  transactions: [],
  recurring: [],
};

const SEEDED_KEY = "envoice:seeded";

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DataSnapshot>(EMPTY);
  const [session, setSession] = useState<Session | null>(null);
  const [today] = useState(() => new Date());
  const repoRef = useRef<Repository | null>(null);

  const [rangePreset, setRangePreset] = useState<RangePreset>("this_month");
  const [customRange, setCustomRange] = useState<DateRange | null>(null);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [editor, setEditor] = useState<EditorState>({ open: false, type: "income" });

  const runDemo = useCallback(async (repo: Repository, categories: Category[]) => {
    const plan = demoPlan(categories, new Date());
    const rules = await repo.insertRecurring(plan.rules.map(({ key: _k, ...r }) => (void _k, r)));
    const ids: Record<string, string> = {};
    plan.rules.forEach((r, i) => (ids[r.key] = rules[i].id));
    const txns = await repo.insertTransactions(plan.build(ids));
    return { rules, txns };
  }, []);

  const init = useCallback(
    async (repo: Repository) => {
      try {
        repoRef.current = repo;
        const snap = await repo.load();
        if (snap.categories.length === 0) {
          snap.categories = await repo.insertCategories(defaultCategories());
        }
        if (repo.mode === "local" && !localStorage.getItem(SEEDED_KEY)) {
          localStorage.setItem(SEEDED_KEY, "1");
          if (snap.transactions.length === 0) {
            const { rules, txns } = await runDemo(repo, snap.categories);
            snap.recurring.push(...rules);
            snap.transactions.push(...txns);
          }
        }
        setData(snap);
        setError(null);
        setStatus("ready");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    },
    [runDemo],
  );

  // Bootstrap: Supabase auth if configured, otherwise local mode.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      void Promise.resolve().then(() => init(new LocalRepository()));
      return;
    }
    let active = true;
    sb.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setSession(session);
      if (!session) setStatus("signed_out");
    });
    const { data: sub } = sb.auth.onAuthStateChange((_evt, s) => {
      setSession((prev) => (prev?.user.id === s?.user.id ? prev : s));
      if (!s) {
        setData(EMPTY);
        setStatus("signed_out");
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [init]);

  const userId = session?.user.id;
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !session || !userId) return;
    void Promise.resolve().then(() => init(new SupabaseRepository(sb, userId, session.user.email ?? "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, init]);

  const repo = () => {
    if (!repoRef.current) throw new Error("Not ready");
    return repoRef.current;
  };

  const categoryMap = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);

  const value: FinanceContext = {
    status,
    error,
    mode: isSupabaseConfigured ? "supabase" : "local",
    today,
    profile: data.profile,
    categories: data.categories,
    categoryMap,
    transactions: data.transactions,
    recurring: data.recurring,
    hasDemoData: data.transactions.some((t) => t.is_demo) || data.recurring.some((r) => r.is_demo),

    rangePreset,
    setRangePreset,
    customRange,
    setCustomRange,
    year,
    setYear,

    editor,
    openEditor: (s) => setEditor({ ...s, open: true }),
    closeEditor: () => setEditor((e) => ({ ...e, open: false })),

    async addTransaction(t) {
      const [created] = await repo().insertTransactions([t]);
      setData((d) => ({ ...d, transactions: [...d.transactions, created] }));
      return created;
    },
    async updateTransaction(id, patch) {
      const updated = await repo().updateTransaction(id, patch);
      setData((d) => ({ ...d, transactions: d.transactions.map((t) => (t.id === id ? updated : t)) }));
      return updated;
    },
    async deleteTransaction(id) {
      await repo().deleteTransactions([id]);
      setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }));
    },
    async addCategory(c) {
      const [created] = await repo().insertCategories([c]);
      setData((d) => ({ ...d, categories: [...d.categories, created] }));
      return created;
    },
    async updateCategory(id, patch) {
      const updated = await repo().updateCategory(id, patch);
      setData((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? updated : c)) }));
    },
    async deleteCategory(id, reassignTo) {
      await repo().deleteCategory(id, reassignTo);
      setData((d) => ({
        ...d,
        categories: d.categories.filter((c) => c.id !== id),
        transactions: d.transactions.map((t) => (t.category_id === id ? { ...t, category_id: reassignTo } : t)),
        recurring: d.recurring.map((r) => (r.category_id === id ? { ...r, category_id: reassignTo } : r)),
      }));
    },
    async addRecurring(r) {
      const [created] = await repo().insertRecurring([r]);
      setData((d) => ({ ...d, recurring: [...d.recurring, created] }));
    },
    async updateRecurring(id, patch) {
      const updated = await repo().updateRecurring(id, patch);
      setData((d) => ({ ...d, recurring: d.recurring.map((r) => (r.id === id ? updated : r)) }));
    },
    async deleteRecurring(id) {
      await repo().deleteRecurring(id);
      setData((d) => ({
        ...d,
        recurring: d.recurring.filter((r) => r.id !== id),
        transactions: d.transactions.map((t) => (t.recurring_id === id ? { ...t, recurring_id: null } : t)),
      }));
    },
    async updateProfile(p) {
      const profile = await repo().updateProfile(p);
      setData((d) => ({ ...d, profile }));
    },
    async loadDemoData() {
      const { rules, txns } = await runDemo(repo(), data.categories);
      setData((d) => ({ ...d, recurring: [...d.recurring, ...rules], transactions: [...d.transactions, ...txns] }));
      return txns.length;
    },
    async removeDemoData() {
      await repo().removeDemoData();
      setData((d) => {
        const demoRules = new Set(d.recurring.filter((r) => r.is_demo).map((r) => r.id));
        return {
          ...d,
          transactions: d.transactions
            .filter((t) => !t.is_demo)
            .map((t) => (t.recurring_id && demoRules.has(t.recurring_id) ? { ...t, recurring_id: null } : t)),
          recurring: d.recurring.filter((r) => !r.is_demo),
        };
      });
    },
    async resetLocal() {
      const r = repo();
      if (r.reset) await r.reset();
      localStorage.setItem(SEEDED_KEY, "1");
      setStatus("loading");
      await init(new LocalRepository());
    },
    async signOut() {
      await getSupabase()?.auth.signOut();
    },
    async reload() {
      if (!repoRef.current) return;
      setStatus("loading");
      await init(repoRef.current);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFinance must be used inside FinanceProvider");
  return v;
}
