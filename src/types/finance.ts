export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills & Utilities',
  'Subscriptions',
  'Entertainment',
  'Health',
  'Transfers',
  'Income',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const BUDGET_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills & Utilities',
  'Subscriptions',
  'Entertainment',
  'Health',
  'Transfers',
  'Other',
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export type TransactionChannel =
  | 'UPI'
  | 'Card'
  | 'NetBanking'
  | 'Bank Transfer'
  | 'Cash'
  | 'Other';

export type TransactionType = 'debit' | 'credit';

export interface UserProfile {
  uid: string;
  displayName: string;
  currency: CurrencyCode;
  monthlyIncome: number;
  monthlySpendLimit: number;
  seededDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  merchant: string;
  normalizedMerchant: string;
  amount: number;
  type: TransactionType;
  category: ExpenseCategory;
  channel: TransactionChannel;
  accountHint: string;
  referenceId: string;
  rawSnippet: string;
  confidence: number;
  isRecurring: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParsedTransactionDraft {
  tempId: string;
  date: string;
  month: string;
  merchant: string;
  normalizedMerchant: string;
  amount: number;
  type: TransactionType;
  category: ExpenseCategory;
  channel: TransactionChannel;
  accountHint: string;
  referenceId: string;
  rawSnippet: string;
  confidence: number;
  isRecurring: boolean;
  reasoning?: string;
  matchedRulePattern?: string;
  selected: boolean;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  month: string;
  category: BudgetCategory;
  limitAmount: number;
  alertThresholdPct: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategorizationRule {
  id: string;
  ownerId: string;
  pattern: string;
  matchType: 'contains' | 'exact';
  category: ExpenseCategory;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthlyInsightReport {
  headline: string;
  insights: Array<{
    title: string;
    detail: string;
    severity: 'info' | 'warning' | 'alert';
  }>;
  savingsTip: string;
}

export interface OverspendingAlert {
  id: string;
  category: BudgetCategory | 'Overall Monthly Cap';
  spent: number;
  limit: number;
  pct: number;
  thresholdPct: number;
  severity: 'warning' | 'exceeded';
  projectedMonthEnd: number;
}
