import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Plus, Search, Trash2 } from 'lucide-react';
import {
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  TransactionRecord,
} from '../types/finance';
import { formatMoney, formatMonthLabel } from '../lib/financeAnalytics';
import { CategoryIconTile } from '../lib/categoryIcons';

interface TransactionsViewProps {
  month: string;
  currency: CurrencyCode;
  transactions: TransactionRecord[];
  loadingData: boolean;
  initialCategoryFilter: ExpenseCategory | 'All';
  onClearCategoryFilter: () => void;
  onUpdateCategory: (txId: string, category: ExpenseCategory) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onCreateRule: (
    pattern: string,
    matchType: 'contains' | 'exact',
    category: ExpenseCategory
  ) => Promise<void>;
  onOpenImporter: () => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  month,
  currency,
  transactions,
  loadingData,
  initialCategoryFilter,
  onClearCategoryFilter,
  onUpdateCategory,
  onDeleteTransaction,
  onCreateRule,
  onOpenImporter,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'All'>(
    initialCategoryFilter
  );
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [ruleSavedId, setRuleSavedId] = useState<string | null>(null);

  React.useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (categoryFilter !== 'All' && tx.category !== categoryFilter) return false;
      if (channelFilter !== 'All' && tx.channel !== channelFilter) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tx.normalizedMerchant.toLowerCase().includes(q) ||
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.referenceId.toLowerCase().includes(q) ||
        tx.rawSnippet.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, categoryFilter, channelFilter, typeFilter]);

  const filteredDebitTotal = useMemo(
    () => filtered.filter((t) => t.type === 'debit').reduce((s, t) => s + t.amount, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Merchant',
      'Category',
      'Type',
      'Amount',
      'Channel',
      'AccountHint',
      'ReferenceId',
      'Recurring',
    ];
    const rows = filtered.map((t) =>
      [
        t.date,
        `"${t.normalizedMerchant.replace(/"/g, '""')}"`,
        `"${t.category}"`,
        t.type,
        t.amount,
        t.channel,
        `"${t.accountHint.replace(/"/g, '""')}"`,
        `"${t.referenceId.replace(/"/g, '""')}"`,
        t.isRecurring ? 'Yes' : 'No',
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clearledger_${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickRule = async (tx: TransactionRecord) => {
    const pattern = tx.normalizedMerchant.toLowerCase().trim();
    if (pattern.length < 2) return;
    await onCreateRule(pattern, 'contains', tx.category);
    setRuleSavedId(tx.id);
    setTimeout(() => setRuleSavedId(null), 2500);
  };

  if (loadingData) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, UPI ref, or SMS..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              const val = e.target.value as ExpenseCategory | 'All';
              setCategoryFilter(val);
              if (val === 'All') onClearCategoryFilter();
            }}
            className="text-xs font-medium border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="text-xs font-medium border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="All">All Channels</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="NetBanking">NetBanking</option>
            <option value="Cash">Cash</option>
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'debit', 'credit'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All' : t === 'debit' ? 'Debits' : 'Credits'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} entries ·{' '}
            <strong className="font-mono text-slate-900">
              {formatMoney(filteredDebitTotal, currency)}
            </strong>
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">
            No matching transactions in {formatMonthLabel(month)}
          </p>
          <p className="text-xs text-slate-500">
            Adjust your search filters or import new UPI/bank statements.
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {(searchQuery || categoryFilter !== 'All' || channelFilter !== 'All' || typeFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('All');
                  setChannelFilter('All');
                  setTypeFilter('all');
                  onClearCategoryFilter();
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenImporter}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              Import SMS / CSV
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Merchant & Source</th>
                <th className="py-2.5 px-4">Channel</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((tx) => {
                const isExpanded = expandedId === tx.id;
                return (
                  <React.Fragment key={tx.id}>
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-2.5 px-4 min-w-[220px]">
                        <div className="flex items-center gap-3">
                          <CategoryIconTile category={tx.category} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900">{tx.normalizedMerchant}</div>
                            <div className="text-xs text-slate-500 truncate max-w-xs">
                              {tx.accountHint || tx.merchant}
                              {tx.isRecurring ? ' · Recurring' : ''}
                              {tx.notes ? ` · ${tx.notes}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {tx.channel}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Category for ${tx.normalizedMerchant}`}
                          value={tx.category}
                          onChange={(e) =>
                            onUpdateCategory(tx.id, e.target.value as ExpenseCategory)
                          }
                          className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        >
                          {EXPENSE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            tx.type === 'credit'
                              ? 'text-green-700 font-medium'
                              : 'text-slate-900 font-medium'
                          }
                        >
                          {tx.type === 'credit' ? '+' : '-'}
                          {formatMoney(tx.amount, currency)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickRule(tx)}
                            title={`Create rule: ${tx.normalizedMerchant} → ${tx.category}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer px-1.5 py-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {ruleSavedId === tx.id ? 'Saved' : 'Rule'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                            aria-label="Inspect raw SMS snippet"
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`Delete ${tx.normalizedMerchant}`}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={6} className="px-4 py-3 text-xs text-slate-600 space-y-1">
                          <div className="flex flex-wrap items-center gap-4 text-slate-500">
                            <span>Raw Narration: <strong className="text-slate-700 font-medium">{tx.merchant}</strong></span>
                            {tx.referenceId && (
                              <span>Ref ID: <span className="font-mono text-slate-700">{tx.referenceId}</span></span>
                            )}
                            <span>Confidence: <span className="font-mono text-slate-700">{Math.round(tx.confidence * 100)}%</span></span>
                          </div>
                          {tx.rawSnippet && (
                            <p className="font-mono text-[11px] text-slate-700 pt-1">
                              {tx.rawSnippet}
                            </p>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
