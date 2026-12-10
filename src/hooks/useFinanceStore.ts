import { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { sanitizeTransactionInput } from '../lib/financeAnalytics';
import { buildDemoBudgets, buildDemoRules, buildDemoTransactions } from '../lib/sampleStatements';
import {
  BudgetCategory,
  CategoryBudget,
  CategorizationRule,
  CurrencyCode,
  ExpenseCategory,
  ParsedTransactionDraft,
  TransactionRecord,
  UserProfile,
} from '../types/finance';

const LOCAL_STORAGE_KEY = 'clearledger_guest_workspace_v1';

interface LocalWorkspaceState {
  profile: UserProfile;
  transactions: TransactionRecord[];
  budgets: CategoryBudget[];
  rules: CategorizationRule[];
}

function getInitialLocalWorkspace(month: string): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalWorkspaceState;
      if (parsed && Array.isArray(parsed.transactions)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse failure
  }

  return {
    profile: {
      uid: 'guest-preview',
      displayName: 'Guest Workspace',
      currency: 'INR',
      monthlyIncome: 65000,
      monthlySpendLimit: 32000,
      seededDemo: true,
    },
    transactions: buildDemoTransactions('guest-preview', month),
    budgets: buildDemoBudgets('guest-preview', month),
    rules: buildDemoRules('guest-preview'),
  };
}

export function useFinanceStore(selectedMonth: string) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [localState, setLocalState] = useState<LocalWorkspaceState>(() =>
    getInitialLocalWorkspace(selectedMonth)
  );

  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudTransactions, setCloudTransactions] = useState<TransactionRecord[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<CategoryBudget[]>([]);
  const [cloudRules, setCloudRules] = useState<CategorizationRule[]>([]);

  // Persist guest workspace changes to localStorage
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localState));
      } catch {
        // ignore quota errors
      }
    }
  }, [localState, user]);

  // Ensure user profile doc exists in Firestore on sign-in
  const ensureUserProfile = useCallback(async (firebaseUser: User) => {
    const userPath = `users/${firebaseUser.uid}`;
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const displayName = (firebaseUser.displayName || 'ClearLedger User').trim().slice(0, 80);
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          displayName,
          currency: 'INR',
          monthlyIncome: 65000,
          monthlySpendLimit: 32000,
          seededDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await ensureUserProfile(nextUser);
      } else {
        setCloudProfile(null);
        setCloudTransactions([]);
        setCloudBudgets([]);
        setCloudRules([]);
        setLoadingData(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserProfile]);

  // Firestore listeners (strictly gated on authReady + user.uid)
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) {
      return;
    }

    setLoadingData(true);

    const profilePath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setCloudProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, profilePath)
    );

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      where('month', '==', selectedMonth),
      limit(250)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ ...(d.data() as Omit<TransactionRecord, 'id'>), id: d.id }))
          .sort((a, b) => b.date.localeCompare(a.date));
        setCloudTransactions(rows);
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath)
    );

    const budgetsPath = `users/${uid}/budgets`;
    const budgetsQuery = query(
      collection(db, 'users', uid, 'budgets'),
      where('ownerId', '==', uid),
      where('month', '==', selectedMonth),
      limit(40)
    );
    const unsubBudgets = onSnapshot(
      budgetsQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          ...(d.data() as Omit<CategoryBudget, 'id'>),
          id: d.id,
        }));
        setCloudBudgets(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, budgetsPath)
    );

    const rulesPath = `users/${uid}/rules`;
    const rulesQuery = query(
      collection(db, 'users', uid, 'rules'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubRules = onSnapshot(
      rulesQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          ...(d.data() as Omit<CategorizationRule, 'id'>),
          id: d.id,
        }));
        setCloudRules(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, rulesPath)
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubBudgets();
      unsubRules();
    };
  }, [authReady, user?.uid, selectedMonth]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const saveParsedTransactions = useCallback(
    async (drafts: ParsedTransactionDraft[]) => {
      const selected = drafts.filter((d) => d.selected && d.amount > 0);
      if (selected.length === 0) return 0;

      if (!user) {
        const newRecords: TransactionRecord[] = selected.map((d, idx) => ({
          ...sanitizeTransactionInput({
            ownerId: 'guest-preview',
            date: d.date,
            month: d.month,
            merchant: d.merchant,
            normalizedMerchant: d.normalizedMerchant,
            amount: d.amount,
            type: d.type,
            category: d.category,
            channel: d.channel,
            accountHint: d.accountHint,
            referenceId: d.referenceId,
            rawSnippet: d.rawSnippet,
            confidence: d.confidence,
            isRecurring: d.isRecurring,
            notes: '',
          }),
          id: `tx_local_${Date.now()}_${idx}`,
        }));
        setLocalState((prev) => ({
          ...prev,
          transactions: [...newRecords, ...prev.transactions],
        }));
        return newRecords.length;
      }

      setActionBusy(true);
      const uid = user.uid;
      const basePath = `users/${uid}/transactions`;
      try {
        await ensureUserProfile(user);
        const batch = writeBatch(db);
        const stamp = Date.now();
        selected.slice(0, 100).forEach((d, idx) => {
          const docId = `tx_${stamp}_${idx}`;
          const sanitized = sanitizeTransactionInput({
            ownerId: uid,
            date: d.date,
            month: d.month,
            merchant: d.merchant,
            normalizedMerchant: d.normalizedMerchant,
            amount: d.amount,
            type: d.type,
            category: d.category,
            channel: d.channel,
            accountHint: d.accountHint,
            referenceId: d.referenceId,
            rawSnippet: d.rawSnippet,
            confidence: d.confidence,
            isRecurring: d.isRecurring,
            notes: '',
          });
          batch.set(doc(db, 'users', uid, 'transactions', docId), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        return Math.min(selected.length, 100);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, basePath);
      } finally {
        setActionBusy(false);
      }
    },
    [user, ensureUserProfile]
  );

  const updateTransactionCategory = useCallback(
    async (txId: string, category: ExpenseCategory, notes?: string, isRecurring?: boolean) => {
      if (!user) {
        setLocalState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === txId
              ? {
                  ...t,
                  category,
                  notes: notes !== undefined ? notes.slice(0, 240) : t.notes,
                  isRecurring: isRecurring !== undefined ? isRecurring : t.isRecurring,
                }
              : t
          ),
        }));
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}/transactions/${txId}`;
      try {
        const existing = cloudTransactions.find((t) => t.id === txId);
        await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
          category,
          notes: (notes !== undefined ? notes : existing?.notes || '').slice(0, 240),
          isRecurring: isRecurring !== undefined ? isRecurring : Boolean(existing?.isRecurring),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user, cloudTransactions]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      if (!user) {
        setLocalState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== txId),
        }));
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}/transactions/${txId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [user]
  );

  const upsertCategoryBudget = useCallback(
    async (category: BudgetCategory, limitAmount: number, alertThresholdPct: number) => {
      const safeLimit = Math.min(100000000, Math.max(0, Math.round(limitAmount)));
      const safeThreshold = Math.min(100, Math.max(50, Math.round(alertThresholdPct)));
      const budgetId = `${selectedMonth.replace('-', '')}_${category
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')}`;

      if (!user) {
        setLocalState((prev) => {
          const exists = prev.budgets.some(
            (b) => b.month === selectedMonth && b.category === category
          );
          if (exists) {
            return {
              ...prev,
              budgets: prev.budgets.map((b) =>
                b.month === selectedMonth && b.category === category
                  ? { ...b, limitAmount: safeLimit, alertThresholdPct: safeThreshold }
                  : b
              ),
            };
          }
          return {
            ...prev,
            budgets: [
              ...prev.budgets,
              {
                id: budgetId,
                ownerId: 'guest-preview',
                month: selectedMonth,
                category,
                limitAmount: safeLimit,
                alertThresholdPct: safeThreshold,
              },
            ],
          };
        });
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}/budgets/${budgetId}`;
      try {
        await ensureUserProfile(user);
        const existing = cloudBudgets.find(
          (b) => b.month === selectedMonth && b.category === category
        );
        if (existing) {
          await updateDoc(doc(db, 'users', uid, 'budgets', existing.id), {
            limitAmount: safeLimit,
            alertThresholdPct: safeThreshold,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'budgets', budgetId), {
            ownerId: uid,
            month: selectedMonth,
            category,
            limitAmount: safeLimit,
            alertThresholdPct: safeThreshold,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
      }
    },
    [user, selectedMonth, cloudBudgets, ensureUserProfile]
  );

  const updateMonthlySettings = useCallback(
    async (currency: CurrencyCode, monthlyIncome: number, monthlySpendLimit: number) => {
      const safeIncome = Math.min(100000000, Math.max(0, Math.round(monthlyIncome)));
      const safeLimit = Math.min(100000000, Math.max(0, Math.round(monthlySpendLimit)));

      if (!user) {
        setLocalState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            currency,
            monthlyIncome: safeIncome,
            monthlySpendLimit: safeLimit,
          },
        }));
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}`;
      try {
        await ensureUserProfile(user);
        await updateDoc(doc(db, 'users', uid), {
          displayName: (cloudProfile?.displayName || user.displayName || 'ClearLedger User').slice(0, 80),
          currency,
          monthlyIncome: safeIncome,
          monthlySpendLimit: safeLimit,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user, cloudProfile, ensureUserProfile]
  );

  const addCategorizationRule = useCallback(
    async (pattern: string, matchType: 'contains' | 'exact', category: ExpenseCategory) => {
      const cleanPattern = pattern.trim().slice(0, 80);
      if (cleanPattern.length < 2) return;

      if (!user) {
        const newRule: CategorizationRule = {
          id: `rule_local_${Date.now()}`,
          ownerId: 'guest-preview',
          pattern: cleanPattern,
          matchType,
          category,
          isActive: true,
        };
        setLocalState((prev) => ({
          ...prev,
          rules: [newRule, ...prev.rules],
        }));
        return;
      }

      const uid = user.uid;
      const ruleId = `rule_${Date.now()}`;
      const docPath = `users/${uid}/rules/${ruleId}`;
      try {
        await ensureUserProfile(user);
        await setDoc(doc(db, 'users', uid, 'rules', ruleId), {
          ownerId: uid,
          pattern: cleanPattern,
          matchType,
          category,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    [user, ensureUserProfile]
  );

  const toggleRuleActive = useCallback(
    async (ruleId: string, isActive: boolean) => {
      if (!user) {
        setLocalState((prev) => ({
          ...prev,
          rules: prev.rules.map((r) => (r.id === ruleId ? { ...r, isActive } : r)),
        }));
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}/rules/${ruleId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'rules', ruleId), {
          isActive,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user]
  );

  const deleteCategorizationRule = useCallback(
    async (ruleId: string) => {
      if (!user) {
        setLocalState((prev) => ({
          ...prev,
          rules: prev.rules.filter((r) => r.id !== ruleId),
        }));
        return;
      }

      const uid = user.uid;
      const docPath = `users/${uid}/rules/${ruleId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'rules', ruleId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [user]
  );

  const seedDemoMonth = useCallback(async () => {
    if (!user) {
      setLocalState({
        profile: {
          uid: 'guest-preview',
          displayName: 'Guest Workspace',
          currency: 'INR',
          monthlyIncome: 65000,
          monthlySpendLimit: 32000,
          seededDemo: true,
        },
        transactions: buildDemoTransactions('guest-preview', selectedMonth),
        budgets: buildDemoBudgets('guest-preview', selectedMonth),
        rules: buildDemoRules('guest-preview'),
      });
      return;
    }

    setActionBusy(true);
    const uid = user.uid;
    try {
      await ensureUserProfile(user);
      const batch = writeBatch(db);
      const demoTxs = buildDemoTransactions(uid, selectedMonth).slice(0, 10);
      demoTxs.forEach((tx) => {
        const sanitized = sanitizeTransactionInput(tx);
        batch.set(doc(db, 'users', uid, 'transactions', tx.id), {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const demoBudgets = buildDemoBudgets(uid, selectedMonth).slice(0, 6);
      demoBudgets.forEach((b) => {
        batch.set(doc(db, 'users', uid, 'budgets', b.id), {
          ownerId: uid,
          month: b.month,
          category: b.category,
          limitAmount: b.limitAmount,
          alertThresholdPct: b.alertThresholdPct,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const demoRules = buildDemoRules(uid).slice(0, 4);
      demoRules.forEach((r) => {
        batch.set(doc(db, 'users', uid, 'rules', r.id), {
          ownerId: uid,
          pattern: r.pattern,
          matchType: r.matchType,
          category: r.category,
          isActive: r.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.update(doc(db, 'users', uid), {
        seededDemo: true,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    } finally {
      setActionBusy(false);
    }
  }, [user, selectedMonth, ensureUserProfile]);

  const activeProfile: UserProfile = user
    ? cloudProfile ?? {
        uid: user.uid,
        displayName: user.displayName || 'ClearLedger User',
        currency: 'INR',
        monthlyIncome: 65000,
        monthlySpendLimit: 32000,
        seededDemo: false,
      }
    : localState.profile;

  return {
    user,
    authReady,
    loadingData,
    actionBusy,
    authError,
    profile: activeProfile,
    transactions: user ? cloudTransactions : localState.transactions.filter((t) => t.month === selectedMonth),
    budgets: user ? cloudBudgets : localState.budgets.filter((b) => b.month === selectedMonth),
    rules: user ? cloudRules : localState.rules,
    signInWithGoogle,
    signOutUser,
    saveParsedTransactions,
    updateTransactionCategory,
    deleteTransaction,
    upsertCategoryBudget,
    updateMonthlySettings,
    addCategorizationRule,
    toggleRuleActive,
    deleteCategorizationRule,
    seedDemoMonth,
  };
}
