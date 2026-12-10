import React, { useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CategorizationRule,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  TransactionRecord,
} from '../types/finance';

interface RulesViewProps {
  rules: CategorizationRule[];
  transactions: TransactionRecord[];
  onAddRule: (
    pattern: string,
    matchType: 'contains' | 'exact',
    category: ExpenseCategory
  ) => Promise<void>;
  onToggleRule: (ruleId: string, isActive: boolean) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
  onRecategorizeTransaction: (txId: string, category: ExpenseCategory) => Promise<void>;
}

export const RulesView: React.FC<RulesViewProps> = ({
  rules,
  transactions,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onRecategorizeTransaction,
}) => {
  const [pattern, setPattern] = useState('');
  const [matchType, setMatchType] = useState<'contains' | 'exact'>('contains');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Dining');
  const [applying, setApplying] = useState(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pattern.trim().length < 2) return;
    await onAddRule(pattern.trim(), matchType, category);
    setPattern('');
  };

  const handleApplyToExisting = async () => {
    setApplying(true);
    setAppliedCount(null);
    let updated = 0;
    try {
      const activeRules = rules.filter((r) => r.isActive);
      for (const tx of transactions) {
        const haystack = `${tx.merchant} ${tx.normalizedMerchant} ${tx.rawSnippet}`.toLowerCase();
        for (const rule of activeRules) {
          const pat = rule.pattern.trim().toLowerCase();
          if (pat.length < 2) continue;
          const isMatch =
            rule.matchType === 'exact'
              ? tx.normalizedMerchant.toLowerCase() === pat || tx.merchant.toLowerCase() === pat
              : haystack.includes(pat);
          if (isMatch && tx.category !== rule.category) {
            await onRecategorizeTransaction(tx.id, rule.category);
            updated += 1;
            break;
          }
        }
      }
      setAppliedCount(updated);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Rule Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Auto-Categorization Rules
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Define deterministic merchant or UPI handle rules. Active rules automatically override AI classification on every import.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="rule-pattern" className="block text-xs font-medium text-slate-600 mb-1.5">
              Merchant Keyword or VPA
            </label>
            <input
              id="rule-pattern"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="e.g. blue tokai, zepto, metro"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="rule-match-type" className="block text-xs font-medium text-slate-600 mb-1.5">
              Match Type
            </label>
            <select
              id="rule-match-type"
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as 'contains' | 'exact')}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="contains">Contains</option>
              <option value="exact">Exact</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="rule-category" className="block text-xs font-medium text-slate-600 mb-1.5">
              Category
            </label>
            <select
              id="rule-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pattern.trim().length < 2}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Rule
            </button>
          </div>
        </div>
      </form>

      {/* Saved Rules List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Saved Rules ({rules.length})
            </h3>
            {appliedCount !== null && (
              <p className="text-xs text-teal-700 mt-0.5">
                Updated {appliedCount} existing transaction{appliedCount === 1 ? '' : 's'} in this month.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleApplyToExisting}
            disabled={applying || rules.length === 0 || transactions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${applying ? 'animate-spin' : ''}`} />
            Apply Rules to This Month
          </button>
        </div>

        {rules.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No custom rules yet. Add a merchant keyword above or click &ldquo;+ Rule&rdquo; on any transaction.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6">Keyword / Pattern</th>
                <th className="py-2.5 px-4">Match</th>
                <th className="py-2.5 px-4">Assigned Category</th>
                <th className="py-2.5 px-4">State</th>
                <th className="py-2.5 px-6 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-6 font-mono text-xs font-medium text-slate-900">
                    {rule.pattern}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 capitalize">
                    {rule.matchType}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-slate-800">
                    {rule.category}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id, !rule.isActive)}
                      className={`text-xs font-medium cursor-pointer ${
                        rule.isActive ? 'text-green-700' : 'text-slate-400'
                      }`}
                    >
                      {rule.isActive ? 'Active' : 'Paused'}
                    </button>
                  </td>
                  <td className="py-3 px-6 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`Delete rule ${rule.pattern}`}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
