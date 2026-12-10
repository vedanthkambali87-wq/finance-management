import React, { useMemo, useState } from 'react';
import { Calendar, LogIn, LogOut, Plus } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { useFinanceStore } from './hooks/useFinanceStore';
import { computeMonthlySummary, formatMonthLabel } from './lib/financeAnalytics';
import { ExpenseCategory } from './types/finance';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { RulesView } from './components/RulesView';
import { StatementImporterModal } from './components/StatementImporterModal';
import { ClearLedgerLogo } from './components/ClearLedgerLogo';

type ActiveTab = 'overview' | 'transactions' | 'budgets' | 'rules';

function getDefaultMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const [selectedMonth, setSelectedMonth] = useState<string>(getDefaultMonth);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [importerOpen, setImporterOpen] = useState(false);
  const [importerPrefill, setImporterPrefill] = useState<string | undefined>(undefined);
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'All'>('All');

  const store = useFinanceStore(selectedMonth);

  const summary = useMemo(
    () =>
      computeMonthlySummary(
        store.transactions,
        store.budgets,
        selectedMonth,
        store.profile.monthlySpendLimit
      ),
    [store.transactions, store.budgets, selectedMonth, store.profile.monthlySpendLimit]
  );

  const handleOpenImporter = (prefillText?: string) => {
    setImporterPrefill(prefillText);
    setImporterOpen(true);
  };

  const handleSelectCategoryFilter = (cat: ExpenseCategory) => {
    setCategoryFilter(cat);
    setActiveTab('transactions');
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'budgets', label: 'Budgets & Alerts' },
    { id: 'rules', label: 'Auto-Rules' },
  ];

  const pageHeading: Record<ActiveTab, string> = {
    overview: 'Monthly Spending Overview',
    transactions: 'Categorized Transaction Ledger',
    budgets: 'Category Caps & Overspending Alerts',
    rules: 'Merchant Auto-Categorization Rules',
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Brand Wordmark & Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClearLedgerLogo className="w-7 h-7 shrink-0" />
              <span>ClearLedger</span>
            </button>

            {/* Zone 2: Concise single-line navigation links */}
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-6 overflow-x-auto h-full"
            >
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'border-teal-700 text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Primary Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => handleOpenImporter()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Import SMS / CSV
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Container */}
        <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Workspace Context Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 headline-balance">
                {pageHeading[activeTab]}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                <span>{formatMonthLabel(selectedMonth)}</span>
                <span aria-hidden="true">·</span>
                <span>{store.transactions.length} transactions</span>
                {summary.alerts.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-700 font-medium">
                      {summary.alerts.length} overspending{' '}
                      {summary.alerts.length === 1 ? 'alert' : 'alerts'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Month Switcher */}
              <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="month"
                  aria-label="Select month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="bg-transparent font-mono text-xs text-slate-800 focus:outline-none cursor-pointer"
                />
              </label>

              {/* Auth / Cloud Sync Control */}
              {store.user ? (
                <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
                  <span className="text-xs text-slate-600 hidden sm:inline truncate max-w-[180px]">
                    {store.user.email || store.profile.displayName}
                  </span>
                  <button
                    type="button"
                    onClick={store.signOutUser}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
                  <span className="text-xs text-slate-500 hidden sm:inline">Sample Preview</span>
                  <button
                    type="button"
                    onClick={store.signInWithGoogle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          </div>

          {store.authError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              {store.authError}
            </div>
          )}

          {/* Active View with crisp compositor-only transition */}
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && (
              <OverviewView
                month={selectedMonth}
                profile={store.profile}
                transactions={store.transactions}
                summary={summary}
                loadingData={store.loadingData}
                actionBusy={store.actionBusy}
                onOpenImporter={handleOpenImporter}
                onSeedDemo={store.seedDemoMonth}
                onSelectCategoryFilter={handleSelectCategoryFilter}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                month={selectedMonth}
                currency={store.profile.currency}
                transactions={store.transactions}
                loadingData={store.loadingData}
                initialCategoryFilter={categoryFilter}
                onClearCategoryFilter={() => setCategoryFilter('All')}
                onUpdateCategory={store.updateTransactionCategory}
                onDeleteTransaction={store.deleteTransaction}
                onCreateRule={store.addCategorizationRule}
                onOpenImporter={() => handleOpenImporter()}
              />
            )}

            {activeTab === 'budgets' && (
              <BudgetsView
                month={selectedMonth}
                profile={store.profile}
                summary={summary}
                onUpdateMonthlySettings={store.updateMonthlySettings}
                onUpsertCategoryBudget={store.upsertCategoryBudget}
              />
            )}

            {activeTab === 'rules' && (
              <RulesView
                rules={store.rules}
                transactions={store.transactions}
                onAddRule={store.addCategorizationRule}
                onToggleRule={store.toggleRuleActive}
                onDeleteRule={store.deleteCategorizationRule}
                onRecategorizeTransaction={store.updateTransactionCategory}
              />
            )}
          </motion.div>
        </main>

        <StatementImporterModal
          isOpen={importerOpen}
          onClose={() => {
            setImporterOpen(false);
            setImporterPrefill(undefined);
          }}
          defaultMonth={selectedMonth}
          currency={store.profile.currency}
          rules={store.rules}
          initialRawText={importerPrefill}
          onSaveTransactions={store.saveParsedTransactions}
          onCreateRule={store.addCategorizationRule}
        />
      </div>
    </MotionConfig>
  );
}
