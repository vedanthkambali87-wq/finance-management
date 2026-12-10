import {
  BUDGET_CATEGORIES,
  BudgetCategory,
  CategoryBudget,
  CurrencyCode,
  ExpenseCategory,
  OverspendingAlert,
  TransactionRecord,
} from '../types/finance';

export const CATEGORY_COLOR_MAP: Record<ExpenseCategory, string> = {
  'Food & Dining': '#0F766E',
  Groceries: '#16A34A',
  Transport: '#0284C7',
  Shopping: '#D97706',
  'Bills & Utilities': '#475569',
  Subscriptions: '#7C3AED',
  Entertainment: '#DB2777',
  Health: '#059669',
  Transfers: '#64748B',
  Income: '#15803D',
  Other: '#94A3B8',
};

export const DEFAULT_CATEGORY_BUDGETS_INR: Record<BudgetCategory, number> = {
  'Food & Dining': 6000,
  Groceries: 5500,
  Transport: 3500,
  Shopping: 5000,
  'Bills & Utilities': 8500,
  Subscriptions: 2000,
  Entertainment: 2500,
  Health: 2000,
  Transfers: 5000,
  Other: 2500,
};

export function formatMoney(amount: number, currency: CurrencyCode = 'INR', compact = false): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function getMonthDays(monthStr: string): number {
  const [year, month] = monthStr.split('-').map(Number);
  if (!year || !month) return 30;
  return new Date(year, month, 0).getDate();
}

export function formatMonthLabel(monthStr: string): string {
  const [year, month] = monthStr.split('-').map(Number);
  if (!year || !month) return monthStr;
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  );
}

export function getReferenceElapsedDays(monthStr: string): number {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const totalDays = getMonthDays(monthStr);
  if (monthStr === currentMonth) {
    return Math.max(1, Math.min(totalDays, now.getDate()));
  }
  return totalDays;
}

export function sanitizeTransactionInput(
  tx: Omit<TransactionRecord, 'id' | 'createdAt' | 'updatedAt'>
): Omit<TransactionRecord, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    ownerId: tx.ownerId.slice(0, 128),
    date: /^\d{4}-\d{2}-\d{2}$/.test(tx.date) ? tx.date : `${tx.month}-01`,
    month: /^\d{4}-\d{2}$/.test(tx.month) ? tx.month : tx.date.slice(0, 7),
    merchant: (tx.merchant || 'Unknown Merchant').trim().slice(0, 120),
    normalizedMerchant: (tx.normalizedMerchant || tx.merchant || 'Unknown Merchant').trim().slice(0, 120),
    amount: Math.min(100000000, Math.max(0.01, Math.round(Number(tx.amount) * 100) / 100)),
    type: tx.type === 'credit' ? 'credit' : 'debit',
    category: tx.category,
    channel: tx.channel,
    accountHint: (tx.accountHint || '').trim().slice(0, 60),
    referenceId: (tx.referenceId || '').trim().slice(0, 64),
    rawSnippet: (tx.rawSnippet || '').trim().slice(0, 400),
    confidence: Math.min(1, Math.max(0, Number(tx.confidence) || 0.8)),
    isRecurring: Boolean(tx.isRecurring),
    notes: (tx.notes || '').trim().slice(0, 240),
  };
}

export interface CategorySummaryRow {
  category: BudgetCategory;
  spent: number;
  count: number;
  sharePct: number;
  limit: number;
  thresholdPct: number;
  utilizationPct: number;
  remaining: number;
  budgetId?: string;
}

export interface MonthlySummaryMetrics {
  totalSpent: number;
  totalIncome: number;
  netCashflow: number;
  savingsRatePct: number;
  debitCount: number;
  creditCount: number;
  recurringTotal: number;
  upiSharePct: number;
  smallTicketUpiCount: number;
  smallTicketUpiTotal: number;
  categoryRows: CategorySummaryRow[];
  topMerchants: Array<{ merchant: string; total: number; count: number; category: ExpenseCategory }>;
  channelTotals: Array<{ channel: string; total: number; count: number; pct: number }>;
  alerts: OverspendingAlert[];
  dailySeries: Array<{
    day: number;
    date: string;
    dailySpent: number;
    cumulativeSpent: number;
    idealPace: number;
  }>;
  projectedMonthEndSpend: number;
}

export function computeMonthlySummary(
  transactions: TransactionRecord[],
  budgets: CategoryBudget[],
  month: string,
  monthlySpendLimit: number
): MonthlySummaryMetrics {
  const monthTx = transactions.filter((t) => t.month === month);
  const debits = monthTx.filter((t) => t.type === 'debit');
  const credits = monthTx.filter((t) => t.type === 'credit');

  const totalSpent = debits.reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = credits.reduce((sum, t) => sum + t.amount, 0);
  const netCashflow = totalIncome - totalSpent;
  const savingsRatePct = totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100) : 0;

  const recurringTotal = debits
    .filter((t) => t.isRecurring)
    .reduce((sum, t) => sum + t.amount, 0);

  const upiDebits = debits.filter((t) => t.channel === 'UPI');
  const upiTotal = upiDebits.reduce((sum, t) => sum + t.amount, 0);
  const upiSharePct = totalSpent > 0 ? Math.round((upiTotal / totalSpent) * 100) : 0;

  const smallTicketUpi = upiDebits.filter((t) => t.amount <= 500);
  const smallTicketUpiCount = smallTicketUpi.length;
  const smallTicketUpiTotal = smallTicketUpi.reduce((sum, t) => sum + t.amount, 0);

  const budgetByCat = new Map<BudgetCategory, CategoryBudget>();
  budgets
    .filter((b) => b.month === month)
    .forEach((b) => budgetByCat.set(b.category, b));

  const spentByCat = new Map<BudgetCategory, { spent: number; count: number }>();
  for (const tx of debits) {
    const cat: BudgetCategory =
      tx.category === 'Income' ? 'Other' : (tx.category as BudgetCategory);
    const prev = spentByCat.get(cat) ?? { spent: 0, count: 0 };
    spentByCat.set(cat, { spent: prev.spent + tx.amount, count: prev.count + 1 });
  }

  const categoryRows: CategorySummaryRow[] = BUDGET_CATEGORIES.map((category) => {
    const stats = spentByCat.get(category) ?? { spent: 0, count: 0 };
    const budgetDoc = budgetByCat.get(category);
    const limit = budgetDoc ? budgetDoc.limitAmount : 0;
    const thresholdPct = budgetDoc ? budgetDoc.alertThresholdPct : 80;
    const utilizationPct = limit > 0 ? Math.round((stats.spent / limit) * 100) : 0;
    return {
      category,
      spent: stats.spent,
      count: stats.count,
      sharePct: totalSpent > 0 ? Math.round((stats.spent / totalSpent) * 100) : 0,
      limit,
      thresholdPct,
      utilizationPct,
      remaining: limit > 0 ? limit - stats.spent : 0,
      budgetId: budgetDoc?.id,
    };
  }).sort((a, b) => b.spent - a.spent);

  const daysInMonth = getMonthDays(month);
  const elapsedDays = getReferenceElapsedDays(month);

  const alerts: OverspendingAlert[] = [];
  for (const row of categoryRows) {
    if (row.limit > 0 && row.utilizationPct >= row.thresholdPct) {
      const projected = Math.round((row.spent / elapsedDays) * daysInMonth);
      alerts.push({
        id: `alert-${row.category}`,
        category: row.category,
        spent: row.spent,
        limit: row.limit,
        pct: row.utilizationPct,
        thresholdPct: row.thresholdPct,
        severity: row.utilizationPct >= 100 ? 'exceeded' : 'warning',
        projectedMonthEnd: projected,
      });
    }
  }

  if (monthlySpendLimit > 0) {
    const overallPct = Math.round((totalSpent / monthlySpendLimit) * 100);
    if (overallPct >= 80) {
      alerts.unshift({
        id: 'alert-overall-monthly',
        category: 'Overall Monthly Cap',
        spent: totalSpent,
        limit: monthlySpendLimit,
        pct: overallPct,
        thresholdPct: 80,
        severity: overallPct >= 100 ? 'exceeded' : 'warning',
        projectedMonthEnd: Math.round((totalSpent / elapsedDays) * daysInMonth),
      });
    }
  }

  const merchantMap = new Map<string, { total: number; count: number; category: ExpenseCategory }>();
  for (const tx of debits) {
    const key = tx.normalizedMerchant || tx.merchant;
    const prev = merchantMap.get(key) ?? { total: 0, count: 0, category: tx.category };
    merchantMap.set(key, {
      total: prev.total + tx.amount,
      count: prev.count + 1,
      category: tx.category,
    });
  }
  const topMerchants = Array.from(merchantMap.entries())
    .map(([merchant, val]) => ({ merchant, ...val }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const channelMap = new Map<string, { total: number; count: number }>();
  for (const tx of debits) {
    const prev = channelMap.get(tx.channel) ?? { total: 0, count: 0 };
    channelMap.set(tx.channel, { total: prev.total + tx.amount, count: prev.count + 1 });
  }
  const channelTotals = Array.from(channelMap.entries())
    .map(([channel, val]) => ({
      channel,
      total: val.total,
      count: val.count,
      pct: totalSpent > 0 ? Math.round((val.total / totalSpent) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const dailyBuckets = new Map<number, number>();
  for (const tx of debits) {
    const day = Number(tx.date.slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      dailyBuckets.set(day, (dailyBuckets.get(day) ?? 0) + tx.amount);
    }
  }

  const dailySeries: MonthlySummaryMetrics['dailySeries'] = [];
  let running = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const daySpend = dailyBuckets.get(d) ?? 0;
    running += daySpend;
    const idealPace = monthlySpendLimit > 0 ? (monthlySpendLimit / daysInMonth) * d : 0;
    dailySeries.push({
      day: d,
      date: `${month}-${String(d).padStart(2, '0')}`,
      dailySpent: daySpend,
      cumulativeSpent: running,
      idealPace: Math.round(idealPace),
    });
  }

  const projectedMonthEndSpend = Math.round((totalSpent / elapsedDays) * daysInMonth);

  return {
    totalSpent,
    totalIncome,
    netCashflow,
    savingsRatePct,
    debitCount: debits.length,
    creditCount: credits.length,
    recurringTotal,
    upiSharePct,
    smallTicketUpiCount,
    smallTicketUpiTotal,
    categoryRows,
    topMerchants,
    channelTotals,
    alerts,
    dailySeries,
    projectedMonthEndSpend,
  };
}
