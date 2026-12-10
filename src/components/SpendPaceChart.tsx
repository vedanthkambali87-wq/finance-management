import React, { useMemo, useState } from 'react';
import { CurrencyCode } from '../types/finance';
import { formatMoney } from '../lib/financeAnalytics';

interface DailyPoint {
  day: number;
  date: string;
  dailySpent: number;
  cumulativeSpent: number;
  idealPace: number;
}

interface SpendPaceChartProps {
  series: DailyPoint[];
  monthlyLimit: number;
  currency: CurrencyCode;
}

export const SpendPaceChart: React.FC<SpendPaceChartProps> = ({
  series,
  monthlyLimit,
  currency,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 680;
  const height = 240;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxY = useMemo(() => {
    const maxCum = series.reduce((m, p) => Math.max(m, p.cumulativeSpent), 0);
    const top = Math.max(maxCum, monthlyLimit || 0, 1000);
    return Math.ceil((top * 1.12) / 500) * 500;
  }, [series, monthlyLimit]);

  const xFor = (idx: number) => {
    if (series.length <= 1) return padLeft;
    return padLeft + (idx / (series.length - 1)) * plotW;
  };

  const yFor = (val: number) => {
    return padTop + plotH - (val / maxY) * plotH;
  };

  const actualPath = useMemo(() => {
    if (series.length === 0) return '';
    return series
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(idx).toFixed(1)} ${yFor(pt.cumulativeSpent).toFixed(1)}`)
      .join(' ');
  }, [series, maxY]);

  const areaPath = useMemo(() => {
    if (series.length === 0) return '';
    const lastX = xFor(series.length - 1).toFixed(1);
    const baseY = (padTop + plotH).toFixed(1);
    return `${actualPath} L ${lastX} ${baseY} L ${padLeft} ${baseY} Z`;
  }, [actualPath, series.length]);

  const pacePath = useMemo(() => {
    if (series.length === 0 || monthlyLimit <= 0) return '';
    const startY = yFor(series[0].idealPace).toFixed(1);
    const endY = yFor(monthlyLimit).toFixed(1);
    return `M ${padLeft} ${startY} L ${(padLeft + plotW).toFixed(1)} ${endY}`;
  }, [series, monthlyLimit, maxY]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t));
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Cumulative Spend Pace</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Actual cumulative spending compared against linear monthly cap
          </p>
        </div>
        {activePoint && (
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>Day {activePoint.day}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              Day Spend:{' '}
              <strong className="font-mono font-medium text-slate-900">
                {formatMoney(activePoint.dailySpent, currency)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              Total:{' '}
              <strong className="font-mono font-medium text-teal-700">
                {formatMoney(activePoint.cumulativeSpent, currency)}
              </strong>
            </span>
          </div>
        )}
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Daily cumulative spend pace chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="spendAreaGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Y grid lines and labels */}
          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {formatMoney(tick, currency, true)}
                </text>
              </g>
            );
          })}

          {/* Ideal budget pace dashed line */}
          {pacePath && (
            <path
              d={pacePath}
              fill="none"
              stroke="#94A3B8"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          )}

          {/* Monthly limit horizontal threshold */}
          {monthlyLimit > 0 && monthlyLimit <= maxY && (
            <line
              x1={padLeft}
              y1={yFor(monthlyLimit)}
              x2={width - padRight}
              y2={yFor(monthlyLimit)}
              stroke="#DC2626"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Actual spend area + curve */}
          {areaPath && <path d={areaPath} fill="url(#spendAreaGrad)" />}
          {actualPath && (
            <path
              d={actualPath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.25"
              strokeLinejoin="round"
            />
          )}

          {/* Daily bar ticks along baseline */}
          {series.map((pt, idx) => {
            const barH = pt.dailySpent > 0 ? Math.max(3, (pt.dailySpent / maxY) * plotH) : 0;
            const x = xFor(idx);
            return (
              <g key={pt.day}>
                {barH > 0 && (
                  <rect
                    x={x - 3}
                    y={padTop + plotH - barH}
                    width="6"
                    height={barH}
                    rx="1"
                    fill="#0F766E"
                    fillOpacity={hoveredIdx === idx ? 0.55 : 0.2}
                  />
                )}
                <rect
                  x={x - plotW / Math.max(series.length, 1) / 2}
                  y={padTop}
                  width={Math.max(8, plotW / Math.max(series.length, 1))}
                  height={plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}

          {/* Hover indicator */}
          {hoveredIdx !== null && series[hoveredIdx] && (
            <g>
              <line
                x1={xFor(hoveredIdx)}
                y1={padTop}
                x2={xFor(hoveredIdx)}
                y2={padTop + plotH}
                stroke="#0F172A"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              <circle
                cx={xFor(hoveredIdx)}
                cy={yFor(series[hoveredIdx].cumulativeSpent)}
                r="4"
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}

          {/* X-axis day labels */}
          {series
            .filter((_, i) => i === 0 || i === 4 || i === 9 || i === 14 || i === 19 || i === 24 || i === series.length - 1)
            .map((pt) => {
              const idx = pt.day - 1;
              return (
                <text
                  key={pt.day}
                  x={xFor(idx)}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {pt.day}
                </text>
              );
            })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 pt-1">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-0.5 bg-teal-700 inline-block" />
          Actual Cumulative Spend
        </span>
        {monthlyLimit > 0 && (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0 border-t border-dashed border-slate-400 inline-block" />
              Ideal Linear Pace
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0 border-t border-dashed border-red-500 inline-block" />
              Monthly Cap ({formatMoney(monthlyLimit, currency)})
            </span>
          </>
        )}
      </div>
    </div>
  );
};
