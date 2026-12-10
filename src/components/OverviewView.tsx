import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CATEGORY_COLOR_MAP,
  MonthlySummaryMetrics,
  formatMoney,
  formatMonthLabel,
} from '../lib/financeAnalytics';
import {
  CurrencyCode,
  ExpenseCategory,
  MonthlyInsightReport,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import { SpendPaceChart } from './SpendPaceChart';

interface OverviewViewProps {
  month: string;
  profile: UserProfile;
  transactions: TransactionRecord[];
  summary: MonthlySummaryMetrics;
  loadingData: boolean;
  actionBusy: boolean;
  onOpenImporter: () => void;
  onSeedDemo: () => Promise<void>;
  onSelectCategoryFilter: (category: ExpenseCategory) => void;
  onNavigateTab: (tab: 'overview' | 'transactions' | 'budgets' | 'rules') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  month,
  profile,
  transactions,
  summary,
  loadingData,
  actionBusy,
  onOpenImporter,
  onSeedDemo,
  onSelectCategoryFilter,
  onNavigateTab,
}) => {
  const [insightReport, setInsightReport] = useState<MonthlyInsightReport | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const currency: CurrencyCode = profile.currency || 'INR';
  const budgetRemaining = profile.monthlySpendLimit - summary.totalSpent;
  const overallUtilPct =
    profile.monthlySpendLimit > 0
      ? Math.round((summary.totalSpent / profile.monthlySpendLimit) * 100)
      : 0;

  const handleGenerateInsights = async () => {
    setLoadingInsights(true);
    setInsightError(null);
    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          currency,
          totalSpent: summary.totalSpent,
          totalIncome: summary.totalIncome,
          monthlySpendLimit: profile.monthlySpendLimit,
          categoryBreakdown: summary.categoryRows
            .filter((r) => r.spent > 0 || r.limit > 0)
            .map((r) => ({
              category: r.category,
              spent: r.spent,
              limit: r.limit,
              count: r.count,
            })),
          topMerchants: summary.topMerchants,
          alerts: summary.alerts.map((a) => ({
            category: a.category,
            spent: a.spent,
            limit: a.limit,
            pct: a.pct,
          })),
        }),
      });
      const data = (await response.json()) as MonthlyInsightReport & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate insights.');
      }
      setInsightReport(data);
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : 'Unable to analyze spending.');
    } finally {
      setLoadingInsights(false);
    }
  };

  if (loadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto my-8 space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900 headline-balance">
            No expenses logged for {formatMonthLabel(month)}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Paste your UPI alerts, bank SMS messages, or CSV statement rows to automatically extract merchants, categorize spending, and detect overspending early.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenImporter}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Import SMS / CSV
          </button>
          <button
            type="button"
            onClick={onSeedDemo}
            disabled={actionBusy}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {actionBusy ? 'Loading Sample...' : 'Load Sample Month'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overspending Alerts Strip */}
      {summary.alerts.length > 0 && (
        <section
          aria-label="Overspending alerts"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Overspending Alerts ({summary.alerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('budgets')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Adjust Budget Caps
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {summary.alerts.map((alert) => {
              const isExceeded = alert.severity === 'exceeded';
              return (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-3.5 space-y-1.5 ${
                    isExceeded
                      ? 'border-red-200 bg-red-50/60'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {alert.category}
                    </span>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        isExceeded ? 'text-red-700' : 'text-amber-800'
                      }`}
                    >
                      {isExceeded ? 'Over Budget' : 'Near Cap'} · {alert.pct}%
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 tabular-nums">
                    <span className="font-mono font-medium">
                      {formatMoney(alert.spent, currency)}
                    </span>{' '}
                    spent of{' '}
                    <span className="font-mono">
                      {formatMoney(alert.limit, currency)}
                    </span>{' '}
                    cap
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Projected month-end:{' '}
                    <span className="font-mono text-slate-700">
                      {formatMoney(alert.projectedMonthEnd, currency)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Spent in {formatMonthLabel(month)}</div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatMoney(summary.totalSpent, currency)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {summary.debitCount} debits
            {profile.monthlySpendLimit > 0 ? ` · ${overallUtilPct}% of monthly cap` : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Monthly Cap Remaining</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              budgetRemaining < 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {budgetRemaining < 0
              ? `-${formatMoney(Math.abs(budgetRemaining), currency)}`
              : formatMoney(budgetRemaining, currency)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {budgetRemaining < 0 ? 'Over Limit · ' : 'On Track · '}
            Est. month-end {formatMoney(summary.projectedMonthEndSpend, currency)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Income & Net Cashflow</div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatMoney(summary.netCashflow, currency)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {formatMoney(summary.totalIncome, currency)} credited
            {summary.totalIncome > 0 ? ` · ${summary.savingsRatePct}% retained` : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Small UPI Orders (&le; 500)</div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatMoney(summary.smallTicketUpiTotal, currency)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {summary.smallTicketUpiCount} frequent micro-spends · {summary.upiSharePct}% spend via UPI
          </div>
        </div>
      </section>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Spend Pace + Payment Channels */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <SpendPaceChart
              series={summary.dailySeries}
              monthlyLimit={profile.monthlySpendLimit}
              currency={currency}
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900">
                Payment Channels & Recurring Commitments
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                Recurring:{' '}
                <strong className="font-mono text-slate-800">
                  {formatMoney(summary.recurringTotal, currency)}
                </strong>
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {summary.channelTotals.map((ch) => (
                <div key={ch.channel} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-sm font-medium text-slate-800 w-28 truncate">
                      {ch.channel}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {ch.count} txns
                    </span>
                  </div>
                  <div className="flex items-center gap-4 flex-1 max-w-xs">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-700 rounded-full"
                        style={{ width: `${Math.max(3, ch.pct)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-slate-500 w-9 text-right tabular-nums">
                      {ch.pct}%
                    </span>
                    <span className="text-sm font-mono font-medium text-slate-900 w-24 text-right tabular-nums">
                      {formatMoney(ch.total, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Category Breakdown & Top Merchants */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">Where Your Money Goes</h3>
              <span className="text-xs text-slate-500">Click category to inspect</span>
            </div>

            <div className="divide-y divide-slate-100">
              {summary.categoryRows
                .filter((r) => r.spent > 0 || r.limit > 0)
                .map((row) => {
                  const isOver = row.limit > 0 && row.utilizationPct >= 100;
                  const isNear = row.limit > 0 && !isOver && row.utilizationPct >= row.thresholdPct;
                  const barColor = isOver
                    ? '#DC2626'
                    : isNear
                    ? '#D97706'
                    : CATEGORY_COLOR_MAP[row.category];
                  const fillPct =
                    row.limit > 0
                      ? Math.min(100, row.utilizationPct)
                      : Math.min(100, row.sharePct);

                  return (
                    <button
                      key={row.category}
                      type="button"
                      onClick={() => onSelectCategoryFilter(row.category)}
                      className="w-full py-3 text-left hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: CATEGORY_COLOR_MAP[row.category] }}
                          />
                          <span className="text-sm font-medium text-slate-900 group-hover:text-teal-800 truncate">
                            {row.category}
                          </span>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {row.count}
                          </span>
                        </div>
                        <div className="text-right tabular-nums whitespace-nowrap shrink-0">
                          <span className="text-sm font-mono font-semibold text-slate-900">
                            {formatMoney(row.spent, currency)}
                          </span>
                          {row.limit > 0 && (
                            <span className="text-xs font-mono text-slate-400">
                              {' / '}
                              {formatMoney(row.limit, currency)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(row.spent > 0 ? 3 : 0, fillPct)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <span
                          className={`text-[11px] font-medium whitespace-nowrap shrink-0 tabular-nums ${
                            isOver
                              ? 'text-red-700'
                              : isNear
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {row.limit > 0
                            ? `${row.utilizationPct}% cap`
                            : `${row.sharePct}% spend`}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">Top Merchants</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('transactions')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
              >
                Full Ledger
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {summary.topMerchants.map((m) => (
                <div key={m.merchant} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{m.merchant}</div>
                    <div className="text-xs text-slate-500">
                      {m.category} · {m.count} {m.count === 1 ? 'order' : 'orders'}
                    </div>
                  </div>
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                    {formatMoney(m.total, currency)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Spending Diagnosis Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Monthly Spend Diagnosis
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Generate specific insights from your categorized spending, UPI habits, and budget burn rate.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateInsights}
            disabled={loadingInsights}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loadingInsights ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing Spend...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {insightReport ? 'Refresh Diagnosis' : 'Analyze Month'}
              </>
            )}
          </button>
        </div>

        {insightError && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
            {insightError}
          </div>
        )}

        {insightReport && (
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <p className="text-sm font-medium text-slate-900">{insightReport.headline}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {insightReport.insights.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        item.severity === 'alert'
                          ? 'text-red-700'
                          : item.severity === 'warning'
                          ? 'text-amber-700'
                          : 'text-teal-700'
                      }`}
                    >
                      {item.severity === 'alert'
                        ? 'Action Needed'
                        : item.severity === 'warning'
                        ? 'Watch'
                        : 'Insight'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-teal-200 bg-teal-50/60 text-xs text-teal-950">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Next Action: </span>
                <span>{insightReport.savingsTip}</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
