import React from 'react';
import {
  ArrowLeftRight,
  Car,
  Film,
  HeartPulse,
  Receipt,
  Repeat,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Utensils,
  Wallet,
} from 'lucide-react';
import { ExpenseCategory } from '../types/finance';

export const CATEGORY_ICON_MAP: Record<
  ExpenseCategory,
  { Icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  'Food & Dining': { Icon: Utensils, bg: 'bg-teal-50', fg: 'text-teal-700' },
  Groceries: { Icon: ShoppingBasket, bg: 'bg-green-50', fg: 'text-green-700' },
  Transport: { Icon: Car, bg: 'bg-sky-50', fg: 'text-sky-700' },
  Shopping: { Icon: ShoppingBag, bg: 'bg-amber-50', fg: 'text-amber-700' },
  'Bills & Utilities': { Icon: Receipt, bg: 'bg-slate-100', fg: 'text-slate-700' },
  Subscriptions: { Icon: Repeat, bg: 'bg-violet-50', fg: 'text-violet-700' },
  Entertainment: { Icon: Film, bg: 'bg-rose-50', fg: 'text-rose-700' },
  Health: { Icon: HeartPulse, bg: 'bg-emerald-50', fg: 'text-emerald-700' },
  Transfers: { Icon: ArrowLeftRight, bg: 'bg-slate-100', fg: 'text-slate-600' },
  Income: { Icon: Wallet, bg: 'bg-green-50', fg: 'text-green-700' },
  Other: { Icon: Tag, bg: 'bg-slate-100', fg: 'text-slate-500' },
};

export const CategoryIconTile: React.FC<{
  category: ExpenseCategory;
  size?: 'sm' | 'md';
}> = ({ category, size = 'md' }) => {
  const entry = CATEGORY_ICON_MAP[category] ?? CATEGORY_ICON_MAP.Other;
  const Icon = entry.Icon;
  const dims = size === 'sm' ? 'w-7 h-7 rounded-md' : 'w-8 h-8 rounded-lg';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 ${dims} ${entry.bg} ${entry.fg}`}
    >
      <Icon className={iconSize} />
    </span>
  );
};
