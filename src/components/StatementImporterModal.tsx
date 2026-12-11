import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  FileSpreadsheet,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  CategorizationRule,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ParsedTransactionDraft,
} from '../types/finance';
import { formatMoney } from '../lib/financeAnalytics';
import { safeReadJson, splitStatementIntoChunks } from '../lib/apiClient';
import { SAMPLE_CSV_BATCH, SAMPLE_SMS_BATCH } from '../lib/sampleStatements';

interface StatementImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMonth: string;
  currency: CurrencyCode;
  rules: CategorizationRule[];
  initialRawText?: string;
  onSaveTransactions: (drafts: ParsedTransactionDraft[]) => Promise<number | undefined>;
  onCreateRule: (
    pattern: string,
    matchType: 'contains' | 'exact',
    category: ExpenseCategory
  ) => Promise<void>;
}

export const StatementImporterModal: React.FC<StatementImporterModalProps> = ({
  isOpen,
  onClose,
  defaultMonth,
  currency,
  rules,
  initialRawText,
  onSaveTransactions,
  onCreateRule,
}) => {
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ParsedTransactionDraft[]>([]);
  const [ruleToast, setRuleToast] = useState<string | null>(null);
  const [parseProgress, setParseProgress] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && initialRawText) {
      setRawText(initialRawText);
      setErrorMsg(null);
    }
  }, [isOpen, initialRawText]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Please select a CSV or text statement under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      setErrorMsg(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleParse = async () => {
    if (!rawText.trim()) {
      setErrorMsg('Paste one or more UPI/bank SMS messages or upload a CSV statement first.');
      return;
    }
    setParsing(true);
    setErrorMsg(null);
    setParseProgress(null);
    try {
      const activeRules = rules
        .filter((r) => r.isActive)
        .map((r) => ({ pattern: r.pattern, matchType: r.matchType, category: r.category }));

      const chunks = splitStatementIntoChunks(rawText, 40, 12000);
      const allDrafts: ParsedTransactionDraft[] = [];

      for (let i = 0; i < chunks.length; i++) {
        if (chunks.length > 1) {
          setParseProgress(`Batch ${i + 1} of ${chunks.length}`);
        }
        const response = await fetch('/api/parse-transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: chunks[i],
            defaultMonth,
            customRules: activeRules,
          }),
        });
        const data = await safeReadJson<{
          transactions?: ParsedTransactionDraft[];
          error?: string;
        }>(response);

        if (!response.ok) {
          throw new Error(data.error || `Failed to parse statements (HTTP ${response.status}).`);
        }

        const chunkItems = (data.transactions ?? []).map((item, idx) => ({
          ...item,
          tempId: `${item.tempId}-${i}-${idx}`,
        }));
        allDrafts.push(...chunkItems);
      }

      if (allDrafts.length === 0) {
        setErrorMsg(
          'No debit or credit transactions were detected in that text. Check that amounts and merchants are included.'
        );
      }
      setDrafts(allDrafts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse statements.');
    } finally {
      setParsing(false);
      setParseProgress(null);
    }
  };

  const handleSave = async () => {
    const selectedCount = drafts.filter((d) => d.selected).length;
    if (selectedCount === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveTransactions(drafts);
      setDrafts([]);
      setRawText('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save transactions.');
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (tempId: string, patch: Partial<ParsedTransactionDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d)));
  };

  const handleQuickRule = async (merchant: string, category: ExpenseCategory) => {
    const pattern = merchant.toLowerCase().trim();
    if (pattern.length < 2) return;
    await onCreateRule(pattern, 'contains', category);
    setRuleToast(`Saved auto-rule: "${pattern}" → ${category}`);
    setTimeout(() => setRuleToast(null), 3500);
  };

  const selectedCount = drafts.filter((d) => d.selected).length;
  const selectedTotal = drafts
    .filter((d) => d.selected && d.type === 'debit')
    .reduce((sum, d) => sum + d.amount, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="importer-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="importer-title" className="text-lg font-semibold text-slate-900">
              Import UPI Alerts, Bank SMS, or CSV Statements
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste raw messages or upload a statement export to extract merchants, amounts, and categories automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close importer"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Input toolbar */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sms-statement-input" className="text-sm font-medium text-slate-800">
                Raw SMS / Statement Text
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_SMS_BATCH);
                    setErrorMsg(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load Sample UPI SMS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_CSV_BATCH);
                    setErrorMsg(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load Sample CSV
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload CSV / TXT
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <textarea
              id="sms-statement-input"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Example: Rs.349.00 debited from A/c **4821 on 02-12-26 to VPA swiggy.upi@icici UPI Ref 634188120934"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white transition-colors"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                {rawText.trim() ? `${rawText.trim().split('\n').length} lines ready` : 'Supports HDFC, ICICI, SBI, Axis, GPay, PhonePe, Paytm, and CSV exports'}
              </span>
              <button
                type="button"
                onClick={handleParse}
                disabled={parsing || !rawText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {parsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {parseProgress ? `Parsing ${parseProgress}...` : 'Parsing Statements...'}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Parse & Auto-Categorize
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {ruleToast && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-teal-200 bg-teal-50 text-xs font-medium text-teal-900">
              <Check className="w-4 h-4 shrink-0" />
              <span>{ruleToast}</span>
            </div>
          )}

          {/* Review Table */}
          {drafts.length > 0 && (
            <div className="space-y-3 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Review Extracted Transactions ({selectedCount} of {drafts.length} selected)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Adjust any category before saving or save a merchant as an automatic rule for future imports.
                  </p>
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  Selected Debits:{' '}
                  <strong className="font-mono font-semibold text-slate-900">
                    {formatMoney(selectedTotal, currency)}
                  </strong>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-3 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all parsed transactions"
                          checked={drafts.every((d) => d.selected)}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) => ({ ...d, selected: e.target.checked }))
                            )
                          }
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                      </th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Merchant</th>
                      <th className="py-2.5 px-3">Channel</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-right">Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {drafts.map((d) => (
                      <tr key={d.tempId} className={d.selected ? 'bg-white' : 'bg-slate-50/60 opacity-60'}>
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${d.normalizedMerchant}`}
                            checked={d.selected}
                            onChange={(e) => updateDraft(d.tempId, { selected: e.target.checked })}
                            className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {d.date}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{d.normalizedMerchant}</div>
                          <div className="text-xs text-slate-500 truncate max-w-[240px]">
                            {d.accountHint || d.merchant}
                            {d.isRecurring ? ' · Recurring' : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {d.channel}
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={d.category}
                            onChange={(e) =>
                              updateDraft(d.tempId, {
                                category: e.target.value as ExpenseCategory,
                              })
                            }
                            className="text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          >
                            {EXPENSE_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-sm tabular-nums whitespace-nowrap">
                          <span className={d.type === 'credit' ? 'text-green-700 font-medium' : 'text-slate-900 font-medium'}>
                            {d.type === 'credit' ? '+' : '-'}
                            {formatMoney(d.amount, currency)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleQuickRule(d.normalizedMerchant, d.category)}
                            title={`Always map "${d.normalizedMerchant}" to ${d.category}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Rule
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {drafts.length === 0 && !parsing && (
            <div className="border border-dashed border-slate-200 rounded-lg p-6 text-center space-y-2">
              <FileSpreadsheet className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Ready to turn raw bank alerts into structured spending
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click &ldquo;Load Sample UPI SMS&rdquo; or paste your own alerts above, then hit &ldquo;Parse &amp; Auto-Categorize&rdquo;.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || selectedCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              `Save ${selectedCount > 0 ? selectedCount : ''} Transaction${selectedCount === 1 ? '' : 's'}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
