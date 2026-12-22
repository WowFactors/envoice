import type {
  Category,
  CategoryInput,
  DataSnapshot,
  Profile,
  RecurringInput,
  RecurringRule,
  Transaction,
  TransactionInput,
} from "../types";

/**
 * Storage-agnostic data access. The app talks only to this interface, so the
 * same UI runs on Supabase (production) or the browser (local demo mode).
 */
export interface Repository {
  mode: "local" | "supabase";
  load(): Promise<DataSnapshot>;

  insertTransactions(rows: TransactionInput[]): Promise<Transaction[]>;
  updateTransaction(id: string, patch: Partial<TransactionInput>): Promise<Transaction>;
  deleteTransactions(ids: string[]): Promise<void>;

  insertCategories(rows: CategoryInput[]): Promise<Category[]>;
  updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category>;
  /** Moves transactions & schedules to `reassignTo` (if given), then deletes. */
  deleteCategory(id: string, reassignTo: string | null): Promise<void>;

  insertRecurring(rows: RecurringInput[]): Promise<RecurringRule[]>;
  updateRecurring(id: string, patch: Partial<RecurringInput>): Promise<RecurringRule>;
  deleteRecurring(id: string): Promise<void>;

  updateProfile(patch: Partial<Profile>): Promise<Profile>;
  removeDemoData(): Promise<void>;
  /** Local mode only: wipe everything. */
  reset?(): Promise<void>;
}
