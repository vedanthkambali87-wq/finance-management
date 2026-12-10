import { BudgetCategory, CategoryBudget, CategorizationRule, TransactionRecord } from '../types/finance';

export const SAMPLE_SMS_BATCH = `HDFC Bank: Rs 65,000.00 credited to A/c **4821 on 01-12-26 by NEFT-ACME TECH PAYROLL. Avl Bal Rs 78,420.50
Sent Rs.14,500.00 from HDFC Bank A/c **4821 To NOBROKER RENT PAY via UPI Ref 634109823412 on 02-12-26
Rs.349.00 debited from A/c **4821 on 02-12-26 to VPA swiggy.upi@icici (Swiggy) UPI Ref 634188120934
Paid Rs 682.00 to Zepto Marketplace via GPay UPI Ref 634219023114 on 03-12-26
INR 199.00 spent on ICICI Credit Card **1092 at SPOTIFY INDIA on 03-12-26
UPI/DR/634301294/ZOMATO ORDER/zomato@hdfcbank/Rs.485.00 on 04-12-26
Rs.284.00 debited from SBI A/c **3312 for UBER INDIA SYSTEMS via UPI on 05-12-26 Ref 634410293841
Amt Sent Rs.1,899.00 from HDFC Bank A/c **4821 to AMAZON PAY INDIA on 06-12-26 UPI Ref 634509182736
Rs.749.00 debited from A/c **4821 to AIRTEL FIBER BROADBAND on 07-12-26 UPI Ref 634601928374
Paid Rs.140.00 to CHAI POINT KORAMANGALA via PhonePe UPI on 07-12-26 Ref 634622109481
INR 649.00 spent on ICICI Card **1092 at NETFLIX.COM on 08-12-26
Rs.1,240.00 debited from HDFC **4821 to BLINKIT GROCERY on 08-12-26 UPI Ref 634711902341
Sent Rs.920.00 to RAHUL SHARMA (Dinner split) via GPay UPI on 09-12-26 Ref 634809123456
Rs.1,450.00 debited from ICICI Card **1092 at PVR INOX CINEMAS on 09-12-26
Rs.540.00 debited from HDFC **4821 to PHARMEASY ONLINE on 09-12-26 UPI Ref 634890112233`;

export const SAMPLE_CSV_BATCH = `Date,Narration,Debit,Credit,Channel
2026-12-01,NEFT/ACME TECH SAL DEC,0,65000,Bank Transfer
2026-12-02,UPI/NOBROKER RENT/63410982,14500,0,UPI
2026-12-02,UPI/SWIGGY/63418812,349,0,UPI
2026-12-03,UPI/ZEPTO/63421902,682,0,UPI
2026-12-03,CARD/SPOTIFY INDIA,199,0,Card
2026-12-04,UPI/ZOMATO/63430129,485,0,UPI
2026-12-05,UPI/UBER TRIP/63441029,284,0,UPI
2026-12-06,UPI/AMAZON INDIA/63450918,1899,0,UPI
2026-12-07,UPI/AIRTEL FIBER/63460192,749,0,UPI
2026-12-08,CARD/NETFLIX COM,649,0,Card
2026-12-08,UPI/BLINKIT/63471190,1240,0,UPI
2026-12-09,UPI/SWIGGY DINING/63481200,1180,0,UPI`;

export function buildDemoTransactions(ownerId: string, month = '2026-12'): Omit<TransactionRecord, 'createdAt' | 'updatedAt'>[] {
  const rows: Array<Omit<TransactionRecord, 'id' | 'ownerId' | 'month' | 'createdAt' | 'updatedAt'>> = [
    {
      date: `${month}-01`,
      merchant: 'NEFT-ACME TECH PAYROLL',
      normalizedMerchant: 'Acme Tech Payroll',
      amount: 65000,
      type: 'credit',
      category: 'Income',
      channel: 'Bank Transfer',
      accountHint: 'HDFC **4821',
      referenceId: 'NEFT261201881',
      rawSnippet: 'HDFC Bank: Rs 65,000.00 credited to A/c **4821 by NEFT-ACME TECH PAYROLL',
      confidence: 0.99,
      isRecurring: true,
      notes: 'Monthly salary credit',
    },
    {
      date: `${month}-02`,
      merchant: 'NOBROKER RENT PAY',
      normalizedMerchant: 'NoBroker Rent',
      amount: 14500,
      type: 'debit',
      category: 'Bills & Utilities',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634109823412',
      rawSnippet: 'Sent Rs.14,500.00 from HDFC Bank A/c **4821 To NOBROKER RENT PAY via UPI',
      confidence: 0.98,
      isRecurring: true,
      notes: 'Shared 2BHK apartment rent',
    },
    {
      date: `${month}-02`,
      merchant: 'swiggy.upi@icici',
      normalizedMerchant: 'Swiggy',
      amount: 349,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634188120934',
      rawSnippet: 'Rs.349.00 debited from A/c **4821 to VPA swiggy.upi@icici (Swiggy)',
      confidence: 0.97,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-03`,
      merchant: 'Zepto Marketplace',
      normalizedMerchant: 'Zepto',
      amount: 682,
      type: 'debit',
      category: 'Groceries',
      channel: 'UPI',
      accountHint: 'GPay',
      referenceId: '634219023114',
      rawSnippet: 'Paid Rs 682.00 to Zepto Marketplace via GPay UPI Ref 634219023114',
      confidence: 0.96,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-03`,
      merchant: 'SPOTIFY INDIA',
      normalizedMerchant: 'Spotify',
      amount: 199,
      type: 'debit',
      category: 'Subscriptions',
      channel: 'Card',
      accountHint: 'ICICI **1092',
      referenceId: 'CC10928812',
      rawSnippet: 'INR 199.00 spent on ICICI Credit Card **1092 at SPOTIFY INDIA',
      confidence: 0.99,
      isRecurring: true,
      notes: 'Duo plan',
    },
    {
      date: `${month}-04`,
      merchant: 'ZOMATO ORDER',
      normalizedMerchant: 'Zomato',
      amount: 540,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634301294510',
      rawSnippet: 'UPI/DR/634301294/ZOMATO ORDER/zomato@hdfcbank/Rs.540.00',
      confidence: 0.98,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-04`,
      merchant: 'CHAI POINT KORAMANGALA',
      normalizedMerchant: 'Chai Point',
      amount: 165,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'PhonePe',
      referenceId: '634391204111',
      rawSnippet: 'Paid Rs.165.00 to CHAI POINT KORAMANGALA via PhonePe UPI',
      confidence: 0.95,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-05`,
      merchant: 'UBER INDIA SYSTEMS',
      normalizedMerchant: 'Uber',
      amount: 312,
      type: 'debit',
      category: 'Transport',
      channel: 'UPI',
      accountHint: 'SBI **3312',
      referenceId: '634410293841',
      rawSnippet: 'Rs.312.00 debited from SBI A/c **3312 for UBER INDIA SYSTEMS via UPI',
      confidence: 0.97,
      isRecurring: false,
      notes: 'Office commute',
    },
    {
      date: `${month}-05`,
      merchant: 'SWIGGY BENGALURU',
      normalizedMerchant: 'Swiggy',
      amount: 890,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634488771234',
      rawSnippet: 'Rs.890.00 debited to Swiggy via UPI Ref 634488771234',
      confidence: 0.97,
      isRecurring: false,
      notes: 'Friday dinner',
    },
    {
      date: `${month}-06`,
      merchant: 'AMAZON PAY INDIA',
      normalizedMerchant: 'Amazon',
      amount: 2499,
      type: 'debit',
      category: 'Shopping',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634509182736',
      rawSnippet: 'Amt Sent Rs.2,499.00 from HDFC Bank A/c **4821 to AMAZON PAY INDIA',
      confidence: 0.94,
      isRecurring: false,
      notes: 'Desk lamp & USB-C hub',
    },
    {
      date: `${month}-06`,
      merchant: 'MYNTRA DESIGNS',
      normalizedMerchant: 'Myntra',
      amount: 1849,
      type: 'debit',
      category: 'Shopping',
      channel: 'Card',
      accountHint: 'ICICI **1092',
      referenceId: 'CC10929901',
      rawSnippet: 'INR 1,849.00 spent on ICICI Credit Card **1092 at MYNTRA DESIGNS',
      confidence: 0.96,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-07`,
      merchant: 'AIRTEL FIBER BROADBAND',
      normalizedMerchant: 'Airtel Fiber',
      amount: 943,
      type: 'debit',
      category: 'Bills & Utilities',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634601928374',
      rawSnippet: 'Rs.943.00 debited from A/c **4821 to AIRTEL FIBER BROADBAND',
      confidence: 0.99,
      isRecurring: true,
      notes: 'Home internet',
    },
    {
      date: `${month}-07`,
      merchant: 'BLINKIT GROCERY',
      normalizedMerchant: 'Blinkit',
      amount: 1120,
      type: 'debit',
      category: 'Groceries',
      channel: 'UPI',
      accountHint: 'GPay',
      referenceId: '634644551290',
      rawSnippet: 'Paid Rs 1,120.00 to BLINKIT GROCERY via GPay UPI',
      confidence: 0.97,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-08`,
      merchant: 'NETFLIX.COM',
      normalizedMerchant: 'Netflix',
      amount: 649,
      type: 'debit',
      category: 'Subscriptions',
      channel: 'Card',
      accountHint: 'ICICI **1092',
      referenceId: 'CC10929944',
      rawSnippet: 'INR 649.00 spent on ICICI Card **1092 at NETFLIX.COM',
      confidence: 0.99,
      isRecurring: true,
      notes: 'Standard HD plan',
    },
    {
      date: `${month}-08`,
      merchant: 'ZOMATO INSTANT',
      normalizedMerchant: 'Zomato',
      amount: 1420,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634722889911',
      rawSnippet: 'UPI/ZOMATO/634722889911 Rs.1,420.00 debited',
      confidence: 0.98,
      isRecurring: false,
      notes: 'Weekend group order',
    },
    {
      date: `${month}-09`,
      merchant: 'PVR INOX CINEMAS',
      normalizedMerchant: 'PVR Inox',
      amount: 1450,
      type: 'debit',
      category: 'Entertainment',
      channel: 'Card',
      accountHint: 'ICICI **1092',
      referenceId: 'CC10929988',
      rawSnippet: 'Rs.1,450.00 debited from ICICI Card **1092 at PVR INOX CINEMAS',
      confidence: 0.98,
      isRecurring: false,
      notes: 'Movie tickets + snacks',
    },
    {
      date: `${month}-09`,
      merchant: 'STARBUCKS COFFEE',
      normalizedMerchant: 'Starbucks',
      amount: 460,
      type: 'debit',
      category: 'Food & Dining',
      channel: 'UPI',
      accountHint: 'GPay',
      referenceId: '634801122334',
      rawSnippet: 'Paid Rs.460.00 to STARBUCKS COFFEE via GPay UPI',
      confidence: 0.97,
      isRecurring: false,
      notes: '',
    },
    {
      date: `${month}-09`,
      merchant: 'PHARMEASY ONLINE',
      normalizedMerchant: 'PharmEasy',
      amount: 540,
      type: 'debit',
      category: 'Health',
      channel: 'UPI',
      accountHint: 'HDFC **4821',
      referenceId: '634890112233',
      rawSnippet: 'Rs.540.00 debited from HDFC **4821 to PHARMEASY ONLINE',
      confidence: 0.96,
      isRecurring: false,
      notes: '',
    },
  ];

  return rows.map((row, idx) => ({
    ...row,
    id: `demo_${month.replace('-', '')}_${String(idx + 1).padStart(2, '0')}`,
    ownerId,
    month,
  }));
}

export function buildDemoBudgets(
  ownerId: string,
  month = '2026-12'
): Array<Omit<CategoryBudget, 'createdAt' | 'updatedAt'>> {
  const presets: Array<{ category: BudgetCategory; limitAmount: number; alertThresholdPct: number }> = [
    { category: 'Food & Dining', limitAmount: 3500, alertThresholdPct: 80 },
    { category: 'Groceries', limitAmount: 4000, alertThresholdPct: 80 },
    { category: 'Transport', limitAmount: 2500, alertThresholdPct: 80 },
    { category: 'Shopping', limitAmount: 4000, alertThresholdPct: 80 },
    { category: 'Bills & Utilities', limitAmount: 16000, alertThresholdPct: 85 },
    { category: 'Subscriptions', limitAmount: 1000, alertThresholdPct: 80 },
    { category: 'Entertainment', limitAmount: 1800, alertThresholdPct: 80 },
    { category: 'Health', limitAmount: 1500, alertThresholdPct: 80 },
  ];

  return presets.map((p) => ({
    id: `${month.replace('-', '')}_${p.category.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    ownerId,
    month,
    category: p.category,
    limitAmount: p.limitAmount,
    alertThresholdPct: p.alertThresholdPct,
  }));
}

export function buildDemoRules(
  ownerId: string
): Array<Omit<CategorizationRule, 'createdAt' | 'updatedAt'>> {
  const rules: Array<Pick<CategorizationRule, 'pattern' | 'matchType' | 'category'>> = [
    { pattern: 'swiggy', matchType: 'contains', category: 'Food & Dining' },
    { pattern: 'zomato', matchType: 'contains', category: 'Food & Dining' },
    { pattern: 'zepto', matchType: 'contains', category: 'Groceries' },
    { pattern: 'blinkit', matchType: 'contains', category: 'Groceries' },
    { pattern: 'spotify', matchType: 'contains', category: 'Subscriptions' },
    { pattern: 'nobroker', matchType: 'contains', category: 'Bills & Utilities' },
  ];

  return rules.map((r, i) => ({
    id: `rule_demo_${i + 1}`,
    ownerId,
    pattern: r.pattern,
    matchType: r.matchType,
    category: r.category,
    isActive: true,
  }));
}
