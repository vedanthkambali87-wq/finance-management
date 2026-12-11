import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills & Utilities',
  'Subscriptions',
  'Entertainment',
  'Health',
  'Transfers',
  'Income',
  'Other',
] as const;

const CHANNELS = ['UPI', 'Card', 'NetBanking', 'Bank Transfer', 'Cash', 'Other'] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeCategory(value: string): (typeof EXPENSE_CATEGORIES)[number] {
  const found = EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === String(value || '').trim().toLowerCase());
  return found ?? 'Other';
}

function sanitizeChannel(value: string): (typeof CHANNELS)[number] {
  const found = CHANNELS.find((c) => c.toLowerCase() === String(value || '').trim().toLowerCase());
  return found ?? 'Other';
}

function sanitizeDate(value: string, fallbackMonth: string): { date: string; month: string } {
  const raw = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { date: raw, month: raw.slice(0, 7) };
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    const iso = new Date(parsed).toISOString().slice(0, 10);
    return { date: iso, month: iso.slice(0, 7) };
  }
  const safeMonth = /^\d{4}-\d{2}$/.test(fallbackMonth) ? fallbackMonth : new Date().toISOString().slice(0, 7);
  return { date: `${safeMonth}-01`, month: safeMonth };
}

interface CustomRuleInput {
  pattern: string;
  matchType: 'contains' | 'exact';
  category: string;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  // Parse raw UPI / Bank SMS messages or CSV bank statements using Gemini
  app.post('/api/parse-transactions', async (req, res) => {
    try {
      const { rawText, defaultMonth, customRules } = req.body as {
        rawText?: string;
        defaultMonth?: string;
        customRules?: CustomRuleInput[];
      };

      if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
        res.status(400).json({ error: 'Please paste at least one UPI/bank SMS or statement line.' });
        return;
      }

      if (rawText.length > 120000) {
        res.status(400).json({ error: 'Input is too large for a single request. Please split statements over 120,000 characters.' });
        return;
      }

      const fallbackMonth =
        typeof defaultMonth === 'string' && /^\d{4}-\d{2}$/.test(defaultMonth)
          ? defaultMonth
          : new Date().toISOString().slice(0, 7);

      const rulesList = Array.isArray(customRules) ? customRules.slice(0, 100) : [];
      const ai = getGeminiClient();

      const systemInstruction = `You are a high-precision financial transaction parser for young earners.
Extract every financial transaction (debit/expense or credit/income/refund) from the user's pasted UPI alerts, Indian/global bank SMS messages, or CSV/bank statement rows.

Rules:
1. Never invent transactions that are not present in the input. Ignore OTPs, balance-only alerts with no transaction, or marketing promos.
2. Normalize dates strictly to YYYY-MM-DD. If the SMS omits the year, assume the year from fallbackMonth (${fallbackMonth}).
3. Clean up messy UPI VPAs and bank narrations into both:
   - merchant: raw/clear merchant string from the message (max 100 chars)
   - normalizedMerchant: recognizable brand or person name (e.g., "SWIGGY*INSTAMART BENGALURU" -> "Swiggy Instamart", "UPI/ZEPTO/4321..." -> "Zepto", "ACH-NETFLIX.COM" -> "Netflix").
4. Classify each transaction into EXACTLY one of:
   Food & Dining, Groceries, Transport, Shopping, Bills & Utilities, Subscriptions, Entertainment, Health, Transfers, Income, Other.
   - Salaries, cashback, interest, refunds -> type "credit", category "Income" (or relevant category if refund).
   - Swiggy/Zomato/cafes/chai/restaurants -> Food & Dining.
   - Blinkit/Zepto/BigBasket/DMart/milk/supermarkets -> Groceries.
   - Uber/Ola/Rapido/Metro/IRCTC/petrol/Fastag -> Transport.
   - Amazon/Flipkart/Myntra/Nykaa/Ajio/Meesho -> Shopping.
   - Electricity/broadband/Jio/Airtel/rent/gas/water/credit card bill -> Bills & Utilities.
   - Spotify/Netflix/YouTube/Apple/iCloud/Prime/Gym/SaaS -> Subscriptions (isRecurring: true).
   - BookMyShow/PVR/Steam/events/gaming -> Entertainment.
   - PharmEasy/1mg/Apollo/doctor/lab -> Health.
   - P2P UPI transfers to individuals (e.g. Rahul, Mom, flatmate) -> Transfers.
5. Set channel accurately: UPI, Card, NetBanking, Bank Transfer, Cash, or Other.
6. Keep rawSnippet concise (<= 300 chars) from the source line.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Fallback month if date omits year/day: ${fallbackMonth}\n\nInput SMS / Statement text:\n${rawText}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING, description: 'YYYY-MM-DD date' },
                    merchant: { type: Type.STRING, description: 'Extracted payee or merchant text' },
                    normalizedMerchant: { type: Type.STRING, description: 'Clean canonical merchant name' },
                    amount: { type: Type.NUMBER, description: 'Positive transaction amount' },
                    type: { type: Type.STRING, description: 'debit or credit' },
                    category: { type: Type.STRING, description: 'One of the 11 expense categories' },
                    channel: { type: Type.STRING, description: 'UPI, Card, NetBanking, Bank Transfer, Cash, or Other' },
                    accountHint: { type: Type.STRING, description: 'Masked bank/card/app hint e.g. HDFC **4821 or GPay' },
                    referenceId: { type: Type.STRING, description: 'UPI Ref / UTR / Txn ID if present, else empty string' },
                    rawSnippet: { type: Type.STRING, description: 'Original source line snippet' },
                    confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
                    isRecurring: { type: Type.BOOLEAN, description: 'Whether this appears to be a recurring bill/subscription' },
                    reasoning: { type: Type.STRING, description: 'Short 1-line explanation of categorization' },
                  },
                  required: [
                    'date',
                    'merchant',
                    'normalizedMerchant',
                    'amount',
                    'type',
                    'category',
                    'channel',
                    'accountHint',
                    'referenceId',
                    'rawSnippet',
                    'confidence',
                    'isRecurring',
                  ],
                },
              },
            },
            required: ['transactions'],
          },
        },
      });

      const parsedJson = JSON.parse((response.text ?? '{"transactions":[]}').trim()) as {
        transactions?: Array<Record<string, unknown>>;
      };

      const rawItems = Array.isArray(parsedJson.transactions) ? parsedJson.transactions : [];

      const normalized = rawItems
        .map((item, idx) => {
          const amount = Number(item.amount);
          if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
            return null;
          }
          const { date, month } = sanitizeDate(String(item.date ?? ''), fallbackMonth);
          const merchant = String(item.merchant ?? 'Unknown Merchant').trim().slice(0, 120) || 'Unknown Merchant';
          const normalizedMerchant =
            String(item.normalizedMerchant ?? merchant).trim().slice(0, 120) || merchant;
          const type = String(item.type ?? 'debit').toLowerCase() === 'credit' ? 'credit' : 'debit';
          let category = sanitizeCategory(String(item.category ?? 'Other'));
          let confidence = Math.min(1, Math.max(0, Number(item.confidence ?? 0.85)));
          let matchedRulePattern: string | undefined;

          // Deterministic user-defined rules override model classification
          const haystack = `${merchant} ${normalizedMerchant} ${String(item.rawSnippet ?? '')}`.toLowerCase();
          for (const rule of rulesList) {
            const pat = String(rule.pattern ?? '').trim().toLowerCase();
            if (pat.length < 2) continue;
            const matched =
              rule.matchType === 'exact'
                ? normalizedMerchant.toLowerCase() === pat || merchant.toLowerCase() === pat
                : haystack.includes(pat);
            if (matched) {
              category = sanitizeCategory(rule.category);
              confidence = 1;
              matchedRulePattern = rule.pattern;
              break;
            }
          }

          return {
            tempId: `draft-${Date.now()}-${idx}`,
            date,
            month,
            merchant,
            normalizedMerchant,
            amount: Math.round(amount * 100) / 100,
            type,
            category,
            channel: sanitizeChannel(String(item.channel ?? 'Other')),
            accountHint: String(item.accountHint ?? '').trim().slice(0, 60),
            referenceId: String(item.referenceId ?? '').trim().slice(0, 64),
            rawSnippet: String(item.rawSnippet ?? merchant).trim().slice(0, 400),
            confidence,
            isRecurring: Boolean(item.isRecurring),
            reasoning: matchedRulePattern
              ? `Matched custom rule "${matchedRulePattern}"`
              : String(item.reasoning ?? '').trim().slice(0, 160),
            matchedRulePattern,
            selected: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      res.json({ transactions: normalized });
    } catch (error) {
      console.error('Error in /api/parse-transactions:', error);
      const message = error instanceof Error ? error.message : 'Failed to parse statements.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : message.includes('429') ? 429 : 500;
      res.status(status).json({ error: message });
    }
  });

  // Generate concrete monthly insights & action plan
  app.post('/api/insights', async (req, res) => {
    try {
      const payload = req.body as {
        month?: string;
        currency?: string;
        totalSpent?: number;
        totalIncome?: number;
        monthlySpendLimit?: number;
        categoryBreakdown?: Array<{ category: string; spent: number; limit: number; count: number }>;
        topMerchants?: Array<{ merchant: string; total: number; count: number }>;
        alerts?: Array<{ category: string; spent: number; limit: number; pct: number }>;
      };

      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this monthly expense snapshot for a young earner and produce sharp, concrete, practical insights grounded in the exact numbers:\n${JSON.stringify(payload)}`,
        config: {
          systemInstruction: `You are a practical personal finance analyst for young earners.
Do not give vague platitudes. Reference exact categories, merchant names, amounts, and budget percentages from the provided JSON.
Currency code is ${payload.currency ?? 'INR'}.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'One-sentence factual summary of the month spending.' },
              insights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Short 3-6 word insight heading' },
                    detail: { type: Type.STRING, description: 'Concrete 1-2 sentence explanation citing numbers' },
                    severity: { type: Type.STRING, description: 'info, warning, or alert' },
                  },
                  required: ['title', 'detail', 'severity'],
                },
              },
              savingsTip: { type: Type.STRING, description: 'One concrete weekly action to curb overspending' },
            },
            required: ['headline', 'insights', 'savingsTip'],
          },
        },
      });

      const report = JSON.parse((response.text ?? '{}').trim());
      res.json(report);
    } catch (error) {
      console.error('Error in /api/insights:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate monthly insights.';
      res.status(500).json({ error: message });
    }
  });

  // Always return JSON for unmatched /api routes or JSON parsing errors
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const message = err instanceof Error ? err.message : 'Server error while handling API request.';
        res.status(400).json({ error: message });
        return;
      }
      next(err);
    }
  );

  // Vite middleware in dev; static dist serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClearLedger server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
