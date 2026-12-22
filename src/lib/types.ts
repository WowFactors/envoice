export type TxType = "income" | "expense";

export const PAYMENT_MODES = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Credit Card",
  "Debit Card",
  "Cheque",
  "Other",
] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export type Frequency = "weekly" | "monthly" | "yearly";

export interface Category {
  id: string;
  category_name: string;
  category_type: TxType;
  category_group: string | null;
  icon: string;
  color: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Transaction {
  id: string;
  transaction_type: TxType;
  title: string;
  amount: number;
  category_id: string | null;
  transaction_date: string; // YYYY-MM-DD
  payment_mode: PaymentMode;
  notes: string | null;
  is_demo: boolean;
  recurring_id: string | null;
  recurring_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringRule {
  id: string;
  title: string;
  amount: number;
  category_id: string | null;
  payment_mode: PaymentMode;
  frequency: Frequency;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface Profile {
  name: string;
  email: string;
  business_name: string;
}

export type TransactionInput = Omit<Transaction, "id" | "created_at" | "updated_at">;
export type CategoryInput = Omit<Category, "id" | "created_at">;
export type RecurringInput = Omit<RecurringRule, "id" | "created_at">;

export interface DataSnapshot {
  profile: Profile;
  categories: Category[];
  transactions: Transaction[];
  recurring: RecurringRule[];
}
