import React, { useMemo, useState } from 'react';
import { CATEGORY_COLOR_MAP, CategorySummaryRow, formatMoney } from '../lib/financeAnalytics';
import { CurrencyCode, ExpenseCategory } from '../types/finance';

interface CategoryDonutChartProps {
  rows: CategorySummaryRow[];
  totalSpent: number;
  currency: CurrencyCode;
  onSelectCategory: (category: ExpenseCategory) => void;
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({
  rows,
  totalSpent,
  currency,
  onSelectCategory,
}) => {
  const [hoveredCat, setHoveredCat] = useState<ExpenseCategory | null>(null);

  const activeRows = useMemo(
    () => rows.filter((r) => r.spent > 0),
    [rows]
  );

  const size = 200;
  const center = size / 2;
  const radius = 74;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (totalSpent <= 0) return [];
    let cumulativeFraction = 0;
    return activeRows.map((row) => {
      const fraction = row.spent / totalSpent;
      const dashLength = Math.max(0, fraction * circumference - 2);
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        row,
        fraction,
        dashArray: `${dashLength} ${circumference - dashLength}`,
        dashOffset,
        color: CATEGORY_COLOR_MAP[row.category],
      };
    });
  }, [activeRows, totalSpent, circumference]);

  const hoveredRow = useMemo(
    () => activeRows.find((r) => r.category === hoveredCat) ?? null,
    [activeRows, hoveredCat]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Spending Mix</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Hover a slice or click to inspect transactions
          </p>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {activeRows.length} active categories
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Donut SVG */}
        <div className="relative w-[200px] h-[200px] shrink-0">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Category spending allocation chart"
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => {
              const isHovered = hoveredCat === seg.row.category;
              const isDimmed = hoveredCat !== null && !isHovered;
              return (
                <circle
                  key={seg.row.category}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="butt"
                  opacity={isDimmed ? 0.35 : 1}
                  className="transition-all duration-150 cursor-pointer"
                  onMouseEnter={() => setHoveredCat(seg.row.category)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onClick={() => onSelectCategory(seg.row.category)}
                />
              );
            })}
          </svg>

          {/* Center Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
            <span className="text-[11px] font-medium text-slate-500 truncate max-w-full">
              {hoveredRow ? hoveredRow.category : 'Total Spent'}
            </span>
            <span className="text-base font-bold font-mono text-slate-900 tabular-nums mt-0.5">
              {formatMoney(hoveredRow ? hoveredRow.spent : totalSpent, currency, true)}
            </span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {hoveredRow ? `${hoveredRow.sharePct}% of spend` : '100%'}
            </span>
          </div>
        </div>

        {/* Clean Legend List */}
        <div className="flex-1 w-full divide-y divide-slate-100">
          {activeRows.slice(0, 6).map((row) => {
            const isHovered = hoveredCat === row.category;
            return (
              <button
                key={row.category}
                type="button"
                onMouseEnter={() => setHoveredCat(row.category)}
                onMouseLeave={() => setHoveredCat(null)}
                onClick={() => onSelectCategory(row.category)}
                className={`w-full py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  isHovered ? 'text-teal-800' : 'text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: CATEGORY_COLOR_MAP[row.category] }}
                  />
                  <span className="text-xs font-medium truncate">{row.category}</span>
                </span>
                <span className="text-xs font-mono tabular-nums whitespace-nowrap shrink-0 text-slate-900">
                  {row.sharePct}% · {formatMoney(row.spent, currency, true)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
