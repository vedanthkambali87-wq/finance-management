import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import {
  CATEGORY_COLOR_MAP,
  MonthlySummaryMetrics,
  formatMoney,
  formatMonthLabel,
  getMonthDays,
  getReferenceElapsedDays,
} from '../lib/financeAnalytics';
import { BudgetCategory, CurrencyCode, UserProfile } from '../types/finance';

interface BudgetsViewProps {
  month: string;
  profile: UserProfile;
  summary: MonthlySummaryMetrics;
  onUpdateMonthlySettings: (
    currency: CurrencyCode,
    monthlyIncome: number,
    monthlySpendLimit: number
  ) => Promise<void>;
  onUpsertCategoryBudget: (
    category: BudgetCategory,
    limitAmount: number,
    alertThresholdPct: number
  ) => Promise<void>;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  month,
  profile,
  summary,
  onUpdateMonthlySettings,
  onUpsertCategoryBudget,
}) => {
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlyIncome, setMonthlyIncome] = useState<string>(String(profile.monthlyIncome));
  const [monthlySpendLimit, setMonthlySpendLimit] = useState<string>(
    String(profile.monthlySpendLimit)
  );
  const [savedGlobal, setSavedGlobal] = useState(false);

  const [draftLimits, setDraftLimits] = useState<
    Record<string, { limit: string; threshold: number }>
  >({});
  const [savedCat, setSavedCat] = useState<string | null>(null);

  useEffect(() => {
    setCurrency(profile.currency);
    setMonthlyIncome(String(profile.monthlyIncome));
    setMonthlySpendLimit(String(profile.monthlySpendLimit));
  }, [profile]);

  useEffect(() => {
    const next: Record<string, { limit: string; threshold: number }> = {};
    summary.categoryRows.forEach((row) => {
      next[row.category] = {
        limit: String(row.limit || ''),
        threshold: row.thresholdPct || 80,
      };
    });
    setDraftLimits(next);
  }, [summary.categoryRows]);

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateMonthlySettings(
      currency,
      Number(monthlyIncome) || 0,
      Number(monthlySpendLimit) || 0
    );
    setSavedGlobal(true);
    setTimeout(() => setSavedGlobal(false), 2500);
  };

  const handleSaveCategory = async (category: BudgetCategory) => {
    const draft = draftLimits[category];
    if (!draft) return;
    await onUpsertCategoryBudget(
      category,
      Number(draft.limit) || 0,
      Number(draft.threshold) || 80
    );
    setSavedCat(category);
    setTimeout(() => setSavedCat(null), 2000);
  };

  const daysInMonth = getMonthDays(month);
  const elapsedDays = getReferenceElapsedDays(month);

  return (
    <div className="space-y-6">
      {/* Global Monthly Cap & Currency Form */}
      <form
        onSubmit={handleSaveGlobal}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Spending Cap & Currency
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set your overall monthly ceiling to trigger burn-rate alerts before paycheck-to-paycheck drift sets in.
            </p>
          </div>
          {savedGlobal && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
              <Check className="w-3.5 h-3.5" />
              Saved Targets
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="currency-select" className="block text-xs font-medium text-slate-600 mb-1.5">
              Currency
            </label>
            <select
              id="currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          <div>
            <label htmlFor="monthly-income-input" className="block text-xs font-medium text-slate-600 mb-1.5">
              Expected Monthly Income
            </label>
            <input
              id="monthly-income-input"
              type="number"
              min="0"
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="monthly-cap-input" className="block text-xs font-medium text-slate-600 mb-1.5">
              Total Monthly Spend Cap
            </label>
            <input
              id="monthly-cap-input"
              type="number"
              min="0"
              value={monthlySpendLimit}
              onChange={(e) => setMonthlySpendLimit(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Targets
            </button>
          </div>
        </div>
      </form>

      {/* Per-Category Budget Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Category Caps for {formatMonthLabel(month)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure spending caps and early-warning thresholds (e.g., alert at 80% before hitting 100%).
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Day {elapsedDays} of {daysInMonth}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6">Category</th>
                <th className="py-2.5 px-4 text-right">Spent</th>
                <th className="py-2.5 px-4 text-right">Est. Month-End</th>
                <th className="py-2.5 px-4">Monthly Limit</th>
                <th className="py-2.5 px-4">Alert At</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-6 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {summary.categoryRows.map((row) => {
                const draft = draftLimits[row.category] ?? {
                  limit: String(row.limit || ''),
                  threshold: row.thresholdPct || 80,
                };
                const projected = Math.round((row.spent / elapsedDays) * daysInMonth);
                const isExceeded = row.limit > 0 && row.utilizationPct >= 100;
                const isNear = row.limit > 0 && !isExceeded && row.utilizationPct >= row.thresholdPct;

                return (
                  <tr key={row.category} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CATEGORY_COLOR_MAP[row.category] }}
                        />
                        <span className="font-medium text-slate-900">{row.category}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatMoney(row.spent, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatMoney(projected, currency)}
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        aria-label={`Budget limit for ${row.category}`}
                        value={draft.limit}
                        placeholder="0"
                        onChange={(e) =>
                          setDraftLimits((prev) => ({
                            ...prev,
                            [row.category]: { ...draft, limit: e.target.value },
                          }))
                        }
                        className="w-28 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Alert threshold for ${row.category}`}
                        value={draft.threshold}
                        onChange={(e) =>
                          setDraftLimits((prev) => ({
                            ...prev,
                            [row.category]: { ...draft, threshold: Number(e.target.value) },
                          }))
                        }
                        className="border border-slate-200 rounded-md px-2 py-1.5 text-xs font-mono text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value={70}>70%</option>
                        <option value={80}>80%</option>
                        <option value={85}>85%</option>
                        <option value={90}>90%</option>
                        <option value={95}>95%</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {row.limit === 0 ? (
                        <span className="text-slate-400">No cap set</span>
                      ) : isExceeded ? (
                        <span className="font-medium text-red-700 tabular-nums">
                          Over Budget · {row.utilizationPct}%
                        </span>
                      ) : isNear ? (
                        <span className="font-medium text-amber-700 tabular-nums">
                          Near Cap · {row.utilizationPct}%
                        </span>
                      ) : (
                        <span className="font-medium text-green-700 tabular-nums">
                          On Track · {row.utilizationPct}%
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSaveCategory(row.category)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        {savedCat === row.category ? 'Saved' : 'Apply'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
