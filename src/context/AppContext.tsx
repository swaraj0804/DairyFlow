import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback, useMemo } from 'react';
import { User, Customer, DailyFinanceEntry, MilkInwardEntry, ExpenseEntry } from '../types';
import { apiFetch, parseApiError } from '../utils/api';
import { localDb, type ShiftNotificationSettings, DEFAULT_NOTIFICATION_SETTINGS } from '../db/indexedDb';
import { syncManager } from '../services/syncService';
import { notificationScheduler } from '../services/notificationService';

interface AppState {
  user: User | null;
  token: string | null;
  customers: Customer[];
  dailyFinance: DailyFinanceEntry[];
  milkInward: MilkInwardEntry[];
  expenses: ExpenseEntry[];
  isLoading: boolean;
  // Offline & Sync
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  lastSyncTimestamp: number | null;
  triggerSync: () => Promise<void>;
  // Notifications
  notificationSettings: ShiftNotificationSettings;
  updateNotificationSettings: (settings: Partial<ShiftNotificationSettings>) => Promise<void>;
  requestNotificationPermission: () => Promise<NotificationPermission>;
  sendTestNotification: () => Promise<{ success: boolean; message: string }>;
  // Auth & Data actions
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, profile: { name: string, farmName: string, phone: string }) => Promise<void>;
  signInWithDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  addCustomer: (customer: Customer) => Promise<void>;
  updateCustomer: (id: string, customer: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  updateDailyFinance: (entries: DailyFinanceEntry[], dateStr?: string) => Promise<void>;
  addMilkInward: (entry: MilkInwardEntry) => Promise<void>;
  updateMilkInward: (id: string, entry: Partial<MilkInwardEntry>) => Promise<void>;
  deleteMilkInward: (id: string) => Promise<void>;
  addExpense: (entry: ExpenseEntry) => Promise<void>;
  updateExpense: (id: string, entry: Partial<ExpenseEntry>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateUserProfile: (profile: Partial<User>) => Promise<void>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<{success: boolean, error?: string}>;
}

const AppContext = createContext<AppState | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dailyFinance, setDailyFinance] = useState<DailyFinanceEntry[]>([]);
  const [milkInward, setMilkInward] = useState<MilkInwardEntry[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Sync state
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<number | null>(null);

  // Notification state
  const [notificationSettings, setNotificationSettings] = useState<ShiftNotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);

  // 1. Subscribe to SyncManager updates
  useEffect(() => {
    const unsubscribe = syncManager.subscribe(status => {
      setIsOnline(status.isOnline);
      setIsSyncing(status.isSyncing);
      setPendingSyncCount(status.pendingCount);
      setLastSyncTimestamp(status.lastSyncTimestamp);
    });
    return unsubscribe;
  }, []);

  // 2. Load stored notification settings on mount
  useEffect(() => {
    notificationScheduler.getSettings().then(setNotificationSettings);
  }, []);

  // 3. Load initial data from IndexedDB immediately for instant offline render
  useEffect(() => {
    async function loadFromIndexedDb() {
      try {
        const [cachedInward, cachedFinance, cachedExpenses, cachedCust] = await Promise.all([
          localDb.milkInward.toArray(),
          localDb.dailyFinance.toArray(),
          localDb.expenses.toArray(),
          localDb.customers.toArray()
        ]);

        if (cachedInward.length > 0) setMilkInward(cachedInward);
        if (cachedFinance.length > 0) setDailyFinance(cachedFinance);
        if (cachedExpenses.length > 0) setExpenses(cachedExpenses);
        if (cachedCust.length > 0) setCustomers(cachedCust);

        // Load cached user profile if exists in localStorage
        const savedUser = localStorage.getItem('dairyflow_cached_user');
        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {}
        }
      } catch (err) {
        console.warn('Could not read from IndexedDB cache on startup:', err);
      }
    }
    loadFromIndexedDb();
  }, []);

  // Helper to build auth headers (works with both in-memory Bearer token and HttpOnly session cookie)
  const buildAuthHeaders = useCallback(
    (explicitToken?: string | null, includeJson = false): Record<string, string> => {
      const activeToken = explicitToken !== undefined ? explicitToken : token;
      const headers: Record<string, string> = {};
      if (includeJson) headers['Content-Type'] = 'application/json';
      if (activeToken) headers['Authorization'] = `Bearer ${activeToken}`;
      return headers;
    },
    [token]
  );

  // 4. Server fetch utility with merge into IndexedDB (single parallel round-trip)
  const fetchData = useCallback(async (t?: string | null): Promise<boolean> => {
    const headers = t ? { Authorization: `Bearer ${t}` } : {};
    try {
      const [uRes, cRes, dfRes, miRes, eRes] = await Promise.all([
        apiFetch('/api/user/profile', { headers }).catch(() => null),
        apiFetch('/api/customers', { headers }).catch(() => null),
        apiFetch('/api/daily-finance', { headers }).catch(() => null),
        apiFetch('/api/milk-inward', { headers }).catch(() => null),
        apiFetch('/api/expenses', { headers }).catch(() => null)
      ]);

      if (uRes && uRes.status === 401) {
        setToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('dairyflow_cached_user');
        syncManager.setToken(null, false);
        return false;
      }

      const [userData, customersData, dailyFinanceData, milkInwardData, expensesData] =
        await Promise.all([
          uRes && uRes.ok ? uRes.json().catch(() => null) : Promise.resolve(null),
          cRes && cRes.ok ? cRes.json().catch(() => null) : Promise.resolve(null),
          dfRes && dfRes.ok ? dfRes.json().catch(() => null) : Promise.resolve(null),
          miRes && miRes.ok ? miRes.json().catch(() => null) : Promise.resolve(null),
          eRes && eRes.ok ? eRes.json().catch(() => null) : Promise.resolve(null),
        ]);

      if (userData && !userData.error) {
        setUser(userData);
        localStorage.setItem('dairyflow_cached_user', JSON.stringify(userData));
        syncManager.setToken(t ?? null, true);
      }

      const allPending = await localDb.pendingSync.toArray();
      const pendingDeleteIds = (type: string) =>
        new Set(allPending.filter(p => p.type === type && p.action === 'delete').map(p => p.entityId));

      // Merge server records with any pending offline changes in IndexedDB
      if (Array.isArray(milkInwardData)) {
        const deletedIds = pendingDeleteIds('milkInward');
        const localUnsynced = await localDb.milkInward.filter(m => m._synced === false).toArray();

        const syncedServerItems = milkInwardData
          .filter(s => !deletedIds.has(s.id))
          .map(m => ({ ...m, _synced: true }));
        await localDb.milkInward.bulkPut(syncedServerItems);

        const combined = [
          ...localUnsynced.filter(l => !milkInwardData.some(s => s.id === l.id)),
          ...syncedServerItems
        ];

        setMilkInward(combined);
      }

      if (Array.isArray(customersData)) {
        const deletedIds = pendingDeleteIds('customer');
        const localUnsynced = await localDb.customers.filter(c => c._synced === false).toArray();
        const syncedCust = customersData
          .filter(c => !deletedIds.has(c.id))
          .map(c => ({ ...c, _synced: true }));
        await localDb.customers.bulkPut(syncedCust);
        const combined = [
          ...localUnsynced.filter(l => !customersData.some(s => s.id === l.id)),
          ...syncedCust
        ];
        setCustomers(combined);
      }

      if (Array.isArray(dailyFinanceData)) {
        const syncedFinance = dailyFinanceData.map(df => ({ ...df, _synced: true }));
        await localDb.dailyFinance.bulkPut(syncedFinance);
        setDailyFinance(syncedFinance);
      }

      if (Array.isArray(expensesData)) {
        const deletedIds = pendingDeleteIds('expense');
        const localUnsynced = await localDb.expenses.filter(e => e._synced === false).toArray();
        const syncedExpenses = expensesData
          .filter(e => !deletedIds.has(e.id))
          .map(e => ({ ...e, _synced: true }));
        await localDb.expenses.bulkPut(syncedExpenses);
        const combined = [
          ...localUnsynced.filter(l => !expensesData.some(s => s.id === l.id)),
          ...syncedExpenses
        ];
        setExpenses(combined);
      }

      return Boolean(userData && !userData.error);
    } catch (e) {
      console.warn('Could not sync with server, using offline cached data:', e);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Auth methods
  const signInWithDemo = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        const errMsg = await parseApiError(res, 'Demo login failed');
        throw new Error(errMsg);
      }
      const data = await res.json().catch(() => ({}));
      if (data.token && data.user) {
        setToken(data.token);
        setUser(data.user);
        localStorage.removeItem('token');
        localStorage.removeItem('dairyflow_signed_out');
        localStorage.setItem('dairyflow_cached_user', JSON.stringify(data.user));
        syncManager.setToken(data.token, true);
        await fetchData(data.token);
      } else {
        throw new Error('Demo login returned an invalid response');
      }
    } catch (err) {
      console.warn('Backend demo login error, using local fallback profile:', err);
      const localDemoUser: User = {
        uid: 'demo-farmer-local',
        email: 'demo@dairyflow.farm',
        name: 'Anand Shinde',
        farmName: 'Green Pastures Dairy',
        phone: '+91 98765 43210'
      };
      setUser(localDemoUser);
      localStorage.removeItem('dairyflow_signed_out');
      localStorage.setItem('dairyflow_cached_user', JSON.stringify(localDemoUser));
    } finally {
      setIsLoading(false);
    }
  }, [fetchData]);

  // 5. Restore existing HttpOnly cookie session on mount
  useEffect(() => {
    // Clear any legacy token stored in localStorage from older builds
    localStorage.removeItem('token');

    const signedOut = localStorage.getItem('dairyflow_signed_out') === '1';
    const savedUser = localStorage.getItem('dairyflow_cached_user');

    async function bootstrapSession() {
      if (signedOut) {
        setIsLoading(false);
        return;
      }

      // Instant local-first render if cached user exists, then refresh from server in background
      if (savedUser) {
        try {
          setUser(JSON.parse(savedUser));
          setIsLoading(false);
        } catch {
          localStorage.removeItem('dairyflow_cached_user');
        }
      }

      if (navigator.onLine) {
        const restored = await fetchData(null);
        if (restored) return;
      }

      setIsLoading(false);
    }

    bootstrapSession();
  }, [fetchData]);

  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password: pass })
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Failed to login'));
    }
    const data = await res.json().catch(() => null);
    if (!data || !data.token || !data.user) {
      throw new Error('Unexpected response from login server. Please verify your deployment configuration.');
    }
    setToken(data.token);
    setUser(data.user);
    localStorage.removeItem('token');
    localStorage.removeItem('dairyflow_signed_out');
    localStorage.setItem('dairyflow_cached_user', JSON.stringify(data.user));
    syncManager.setToken(data.token, true);
    await fetchData(data.token);
  }, [fetchData]);

  const signUpWithEmail = useCallback(async (email: string, pass: string, profile: { name: string, farmName: string, phone: string }) => {
    const res = await apiFetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password: pass, ...profile })
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Failed to sign up'));
    }
    const data = await res.json().catch(() => null);
    if (!data || !data.token || !data.user) {
      throw new Error('Unexpected response from signup server. Please verify your deployment configuration.');
    }
    setToken(data.token);
    setUser(data.user);
    localStorage.removeItem('token');
    localStorage.removeItem('dairyflow_signed_out');
    localStorage.setItem('dairyflow_cached_user', JSON.stringify(data.user));
    syncManager.setToken(data.token, true);
    await fetchData(data.token);
  }, [fetchData]);

  const signOut = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
    setCustomers([]);
    setDailyFinance([]);
    setMilkInward([]);
    setExpenses([]);
    localStorage.removeItem('token');
    localStorage.removeItem('dairyflow_cached_user');
    localStorage.setItem('dairyflow_signed_out', '1');
    syncManager.setToken(null, false);
    await Promise.all([
      localDb.customers.clear(),
      localDb.dailyFinance.clear(),
      localDb.milkInward.clear(),
      localDb.expenses.clear(),
      localDb.pendingSync.clear(),
    ]).catch(() => {});
    await syncManager.updatePendingCount();
  }, []);

  // Manual Trigger Sync
  const triggerSync = useCallback(async () => {
    if (user?.uid === 'demo-farmer-local' && navigator.onLine) {
      await signInWithDemo();
    }
    await syncManager.processQueue();
    if (token || user) {
      await fetchData(token);
    }
  }, [token, user, fetchData, signInWithDemo]);

  // Notifications API
  const updateNotificationSettings = useCallback(async (newSettings: Partial<ShiftNotificationSettings>) => {
    const updated = await notificationScheduler.updateSettings(newSettings);
    setNotificationSettings(updated);
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    return await notificationScheduler.requestPermission();
  }, []);

  const sendTestNotification = useCallback(async () => {
    return await notificationScheduler.sendTestNotification();
  }, []);

  // --- DATA MUTATIONS WITH INDEXEDDB OFFLINE CACHING & SYNC ---

  // Milk Inward
  const addMilkInward = useCallback(async (entry: MilkInwardEntry) => {
    const localEntry: MilkInwardEntry = {
      ...entry,
      id: entry.id || Math.random().toString(36).substring(2, 11),
      _synced: false,
      _offlineCreated: true
    };

    // 1. Immediately cache in IndexedDB
    await localDb.milkInward.put(localEntry);

    // 2. Optimistically update React state
    setMilkInward(prev => [localEntry, ...prev.filter(m => m.id !== localEntry.id)]);

    // 3. If online & authenticated, attempt server sync
    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch('/api/milk-inward', {
          method: 'POST',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(entry)
        });

        if (res.ok) {
          const saved = await res.json();
          const syncedEntry = { ...saved, _synced: true, _offlineCreated: false };
          await localDb.milkInward.put(syncedEntry);
          setMilkInward(prev => prev.map(m => m.id === localEntry.id ? syncedEntry : m));
          return;
        }
      } catch (err) {
        console.warn('Network error while adding milk inward. Enqueued for offline sync:', err);
      }
    }

    // 4. If offline or request failed, enqueue in syncManager
    await syncManager.enqueue('milkInward', 'create', localEntry.id, localEntry);
  }, [token, user, buildAuthHeaders]);

  const updateMilkInward = useCallback(async (id: string, partial: Partial<MilkInwardEntry>) => {
    const existing = await localDb.milkInward.get(id);
    const updated = existing ? { ...existing, ...partial, _synced: false } : null;
    if (updated) {
      await localDb.milkInward.put(updated);
    }

    setMilkInward(prev => prev.map(m => m.id === id ? { ...m, ...partial, _synced: false } : m));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/milk-inward/${id}`, {
          method: 'PUT',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(partial)
        });
        if (res.ok) {
          const serverUpdated = await res.json();
          await localDb.milkInward.update(id, { ...serverUpdated, _synced: true });
          setMilkInward(prev => prev.map(m => m.id === id ? { ...m, ...serverUpdated, _synced: true } : m));
          return;
        }
      } catch (err) {
        console.warn('Network error updating milk inward. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('milkInward', 'update', id, partial);
  }, [token, user, buildAuthHeaders]);

  const deleteMilkInward = useCallback(async (id: string) => {
    await localDb.milkInward.delete(id);
    setMilkInward(prev => prev.filter(m => m.id !== id));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/milk-inward/${id}`, {
          method: 'DELETE',
          headers: buildAuthHeaders()
        });
        if (res.ok) return;
      } catch (err) {
        console.warn('Network error deleting milk inward. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('milkInward', 'delete', id, {});
  }, [token, user, buildAuthHeaders]);

  // Daily Finance
  const updateDailyFinance = useCallback(async (entries: DailyFinanceEntry[], dateStr?: string) => {
    const date = dateStr || new Date().toISOString().split('T')[0];

    await localDb.dailyFinance.where('date').equals(date).delete();
    const markedEntries = entries.map(e => ({ ...e, _synced: false }));
    await localDb.dailyFinance.bulkPut(markedEntries);

    setDailyFinance(prev => [...(Array.isArray(prev) ? prev : []).filter(e => e.date !== date), ...markedEntries]);
    setCustomers(prev => prev.map(c => {
      const entry = entries.find(e => e.customerId === c.id);
      if (entry) {
        return { ...c, litres: entry.amount };
      }
      return c;
    }));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch('/api/daily-finance/bulk', {
          method: 'POST',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify({ entries, date })
        });
        if (res.ok) {
          const synced = entries.map(e => ({ ...e, _synced: true }));
          await localDb.dailyFinance.bulkPut(synced);
          setDailyFinance(prev => [...prev.filter(e => e.date !== date), ...synced]);
          return;
        }
      } catch (err) {
        console.warn('Network error updating daily finance. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('dailyFinance', 'update', date, { entries, date });
  }, [token, user, buildAuthHeaders]);

  // Expenses
  const addExpense = useCallback(async (entry: ExpenseEntry) => {
    const localEntry: ExpenseEntry = {
      ...entry,
      id: entry.id || Math.random().toString(36).substring(2, 11),
      _synced: false,
      _offlineCreated: true
    };

    await localDb.expenses.put(localEntry);
    setExpenses(prev => [...(Array.isArray(prev) ? prev : []), localEntry]);

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch('/api/expenses', {
          method: 'POST',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(entry)
        });
        if (res.ok) {
          const saved = await res.json();
          const synced = { ...saved, _synced: true, _offlineCreated: false };
          await localDb.expenses.put(synced);
          setExpenses(prev => prev.map(e => e.id === localEntry.id ? synced : e));
          return;
        }
      } catch (err) {
        console.warn('Network error adding expense. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('expense', 'create', localEntry.id, localEntry);
  }, [token, user, buildAuthHeaders]);

  const updateExpense = useCallback(async (id: string, entry: Partial<ExpenseEntry>) => {
    const existing = await localDb.expenses.get(id);
    if (existing) {
      await localDb.expenses.put({ ...existing, ...entry, _synced: false });
    }
    setExpenses(prev => prev.map(m => m.id === id ? { ...m, ...entry, _synced: false } : m));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/expenses/${id}`, {
          method: 'PUT',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(entry)
        });
        if (res.ok) {
          const updated = await res.json();
          await localDb.expenses.update(id, { ...updated, _synced: true });
          setExpenses(prev => prev.map(m => m.id === id ? { ...m, ...updated, _synced: true } : m));
          return;
        }
      } catch (err) {
        console.warn('Network error updating expense. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('expense', 'update', id, entry);
  }, [token, user, buildAuthHeaders]);

  const deleteExpense = useCallback(async (id: string) => {
    await localDb.expenses.delete(id);
    setExpenses(prev => prev.filter(m => m.id !== id));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/expenses/${id}`, {
          method: 'DELETE',
          headers: buildAuthHeaders()
        });
        if (res.ok) return;
      } catch (err) {
        console.warn('Network error deleting expense. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('expense', 'delete', id, {});
  }, [token, user, buildAuthHeaders]);

  // Customers
  const addCustomer = useCallback(async (customer: Customer) => {
    const localCust: Customer = {
      ...customer,
      id: customer.id || Math.random().toString(36).substring(2, 11)
    };

    await localDb.customers.put(localCust);
    setCustomers(prev => [...(Array.isArray(prev) ? prev : []), localCust]);

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch('/api/customers', {
          method: 'POST',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(customer)
        });
        if (res.ok) {
          const saved = await res.json();
          await localDb.customers.put(saved);
          setCustomers(prev => prev.map(c => c.id === localCust.id ? saved : c));
          return;
        }
      } catch (err) {
        console.warn('Network error adding customer. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('customer', 'create', localCust.id, localCust);
  }, [token, user, buildAuthHeaders]);

  const updateCustomer = useCallback(async (id: string, partial: Partial<Customer>) => {
    const existing = await localDb.customers.get(id);
    if (existing) {
      await localDb.customers.put({ ...existing, ...partial });
    }
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...partial } : c));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/customers/${id}`, {
          method: 'PUT',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify(partial)
        });
        if (res.ok) {
          const updated = await res.json();
          await localDb.customers.put(updated);
          setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));
          return;
        }
      } catch (err) {
        console.warn('Network error updating customer. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('customer', 'update', id, partial);
  }, [token, user, buildAuthHeaders]);

  const deleteCustomer = useCallback(async (id: string) => {
    await localDb.customers.delete(id);
    await localDb.dailyFinance.where('customerId').equals(id).delete();
    setCustomers(prev => prev.filter(c => c.id !== id));
    setDailyFinance(prev => prev.filter(e => e.customerId !== id));

    if (navigator.onLine && (token || (user && user.uid !== 'demo-farmer-local'))) {
      try {
        const res = await apiFetch(`/api/customers/${id}`, {
          method: 'DELETE',
          headers: buildAuthHeaders()
        });
        if (res.ok) return;
      } catch (err) {
        console.warn('Network error deleting customer. Enqueued for sync:', err);
      }
    }

    await syncManager.enqueue('customer', 'delete', id, {});
  }, [token, user, buildAuthHeaders]);

  const updatePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    if (!token && (!user || user.uid === 'demo-farmer-local')) {
      return { success: false, error: 'Not authenticated' };
    }
    try {
      const res = await apiFetch('/api/auth/password', {
        method: 'PUT',
        headers: buildAuthHeaders(undefined, true),
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (!res.ok) {
        return { success: false, error: await parseApiError(res, 'Failed to update password') };
      }
      return { success: true };
    } catch (e) {
      console.error(e);
      return { success: false, error: 'Network error' };
    }
  }, [token, user, buildAuthHeaders]);

  const updateUserProfile = useCallback(async (profile: Partial<User>) => {
    if (user) {
      const updated = { ...user, ...profile };
      setUser(updated);
      localStorage.setItem('dairyflow_cached_user', JSON.stringify(updated));
    }
    if (!token && (!user || user.uid === 'demo-farmer-local')) return;
    try {
      const res = await apiFetch('/api/user/profile', {
        method: 'PUT',
        headers: buildAuthHeaders(undefined, true),
        body: JSON.stringify(profile)
      });
      if (res.ok) {
        const updated = await res.json();
        setUser(updated);
        localStorage.setItem('dairyflow_cached_user', JSON.stringify(updated));
      }
    } catch (e) {
      console.error(e);
    }
  }, [token, user, buildAuthHeaders]);

  const contextValue = useMemo(() => ({
    user,
    token,
    customers,
    dailyFinance,
    milkInward,
    expenses,
    isLoading,
    isOnline,
    isSyncing,
    pendingSyncCount,
    lastSyncTimestamp,
    triggerSync,
    notificationSettings,
    updateNotificationSettings,
    requestNotificationPermission,
    sendTestNotification,
    signInWithEmail,
    signUpWithEmail,
    signInWithDemo,
    signOut,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    updateDailyFinance,
    addMilkInward,
    updateMilkInward,
    deleteMilkInward,
    addExpense,
    updateExpense,
    deleteExpense,
    updateUserProfile,
    updatePassword,
  }), [
    user,
    token,
    customers,
    dailyFinance,
    milkInward,
    expenses,
    isLoading,
    isOnline,
    isSyncing,
    pendingSyncCount,
    lastSyncTimestamp,
    triggerSync,
    notificationSettings,
    updateNotificationSettings,
    requestNotificationPermission,
    sendTestNotification,
    signInWithEmail,
    signUpWithEmail,
    signInWithDemo,
    signOut,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    updateDailyFinance,
    addMilkInward,
    updateMilkInward,
    deleteMilkInward,
    addExpense,
    updateExpense,
    deleteExpense,
    updateUserProfile,
    updatePassword,
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
