import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Moon,
  Plus,
  Save,
  Square,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { Customer, DailyFinanceEntry } from '../types';
import {
  AnimatedNumber,
  AutoAnimateList,
  BentoCard,
  BottomSheet,
  Chip,
  ConfirmSheet,
  EmptyState,
  Field,
  PageHeader,
  PageShell,
  SegmentedControl,
  Stepper,
  StickyActionBar,
} from '../components/bento';
import { ease, springSnappy } from '../lib/motion';
import { cn, formatINNumber, formatINR, toISODateLocal } from '../lib/utils';

interface DailyFinanceViewProps {
  onBack: () => void;
  onNavigateToReports: () => void;
}

type ShiftFilter = 'All' | 'Morning' | 'Evening';

interface CustomerFormState {
  firstName: string;
  lastName: string;
  address: string;
  phone: string;
  email: string;
  milkType: 'Cow' | 'Buffalo';
  litres: string;
  price: string;
  shift: 'Morning' | 'Evening';
}

const EMPTY_FORM: CustomerFormState = {
  firstName: '',
  lastName: '',
  address: '',
  phone: '',
  email: '',
  milkType: 'Cow',
  litres: '2',
  price: '60',
  shift: 'Morning',
};

function compareCustomersByName(a: Customer, b: Customer): number {
  const nameA = `${a.firstName} ${a.lastName}`.trim();
  const nameB = `${b.firstName} ${b.lastName}`.trim();
  return nameA.localeCompare(nameB, 'en', { sensitivity: 'base' });
}

export default function DailyFinanceView({
  onBack,
  onNavigateToReports,
}: DailyFinanceViewProps) {
  const {
    customers,
    dailyFinance,
    updateDailyFinance,
    addCustomer,
    updateCustomer,
    deleteCustomer,
  } = useApp();
  const { showSuccess, showInfo, showError } = useToast();
  const reduced = useReducedMotion() ?? false;

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('All');
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Manual draft entries keyed by customerId for selectedISO (committed only on "Save sheet")
  const [draftEntries, setDraftEntries] = useState<Record<string, DailyFinanceEntry>>({});
  const [isSavingSheet, setIsSavingSheet] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Unsaved-changes guard when leaving the screen or switching dates
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);

  // Add / Edit Customer Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof CustomerFormState, string>>>({});
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState<Customer | null>(null);

  // Brief clover flash per customer row on change/confirm
  const [flashedRowIds, setFlashedRowIds] = useState<Record<string, boolean>>({});

  const triggerRowFlash = (customerIds: string[]) => {
    if (customerIds.length === 0) return;
    setFlashedRowIds((prev) => {
      const next = { ...prev };
      customerIds.forEach((id) => {
        next[id] = true;
      });
      return next;
    });
    window.setTimeout(() => {
      setFlashedRowIds((prev) => {
        const next = { ...prev };
        customerIds.forEach((id) => {
          delete next[id];
        });
        return next;
      });
    }, 420);
  };

  const todayISO = toISODateLocal(new Date());
  const selectedISO = toISODateLocal(selectedDate);
  const isToday = selectedISO === todayISO;

  const formattedDateLabel = useMemo(() => {
    const formatted = selectedDate.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return isToday ? `Today · ${formatted}` : formatted;
  }, [selectedDate, isToday]);

  // Reset local draft whenever the active date changes
  useEffect(() => {
    setDraftEntries({});
    setJustSaved(false);
  }, [selectedISO]);

  // Partition and alphabetically sort customers into Morning first, then Evening
  const { morningCustomers, eveningCustomers, visibleCustomers } = useMemo(() => {
    const morning = customers
      .filter((c) => c.shift !== 'Evening')
      .sort(compareCustomersByName);
    const evening = customers
      .filter((c) => c.shift === 'Evening')
      .sort(compareCustomersByName);

    const visible =
      shiftFilter === 'Morning'
        ? morning
        : shiftFilter === 'Evening'
        ? evening
        : [...morning, ...evening];

    return {
      morningCustomers: morning,
      eveningCustomers: evening,
      visibleCustomers: visible,
    };
  }, [customers, shiftFilter]);

  // Persisted entries for the selected date
  const persistedEntryMap = useMemo(() => {
    const map = new Map<string, DailyFinanceEntry>();
    dailyFinance.forEach((entry) => {
      if (entry.date === selectedISO) {
        map.set(entry.customerId, entry);
      }
    });
    return map;
  }, [dailyFinance, selectedISO]);

  // Effective entry map merging local draft over persisted records
  const entryMap = useMemo(() => {
    const map = new Map<string, DailyFinanceEntry>(persistedEntryMap);
    Object.values(draftEntries).forEach((draft) => {
      if (draft.date === selectedISO) {
        map.set(draft.customerId, draft);
      }
    });
    return map;
  }, [persistedEntryMap, draftEntries, selectedISO]);

  // Exact dirty check comparing effective draft vs persisted baseline
  const unsavedCount = useMemo(() => {
    let changed = 0;
    customers.forEach((customer) => {
      const persisted = persistedEntryMap.get(customer.id);
      const effective = entryMap.get(customer.id);
      const baseAmount = persisted ? persisted.amount : customer.litres;
      const baseConfirmed = persisted?.confirmed ?? false;
      const effAmount = effective ? effective.amount : customer.litres;
      const effConfirmed = effective?.confirmed ?? false;
      if (effAmount !== baseAmount || effConfirmed !== baseConfirmed) {
        changed += 1;
      }
    });
    return changed;
  }, [customers, persistedEntryMap, entryMap]);

  const hasUnsavedChanges = unsavedCount > 0;

  // Live summary across all customers for the selected date
  const summary = useMemo(() => {
    let totalLitres = 0;
    let totalValue = 0;
    let confirmedCount = 0;

    customers.forEach((customer) => {
      const entry = entryMap.get(customer.id);
      const isConfirmed = entry?.confirmed ?? false;
      const qty = entry ? entry.amount : customer.litres;
      if (isConfirmed) {
        confirmedCount += 1;
        totalLitres += qty;
        totalValue += qty * (customer.price || 0);
      }
    });

    return {
      totalLitres,
      totalValue,
      confirmedCount,
      totalCustomers: customers.length,
    };
  }, [customers, entryMap]);

  // Visible scope selection status for the "Select all" toggle
  const visibleConfirmedCount = useMemo(
    () =>
      visibleCustomers.reduce(
        (count, c) => count + (entryMap.get(c.id)?.confirmed ? 1 : 0),
        0
      ),
    [visibleCustomers, entryMap]
  );

  const allVisibleConfirmed =
    visibleCustomers.length > 0 && visibleConfirmedCount === visibleCustomers.length;

  const updateCustomerDraft = (
    customer: Customer,
    updater: (existing: DailyFinanceEntry | undefined) => DailyFinanceEntry
  ) => {
    setJustSaved(false);
    const existing = entryMap.get(customer.id);
    const updated = updater(existing);
    setDraftEntries((prev) => ({
      ...prev,
      [customer.id]: updated,
    }));
    triggerRowFlash([customer.id]);
  };

  const handleQuantityChange = (customer: Customer, newQty: number) => {
    updateCustomerDraft(customer, (existing) => ({
      id: existing?.id || `${selectedISO}_${customer.id}`,
      date: selectedISO,
      customerId: customer.id,
      amount: newQty,
      confirmed: existing?.confirmed ?? false,
    }));
  };

  const handleToggleConfirm = (customer: Customer) => {
    updateCustomerDraft(customer, (existing) => ({
      id: existing?.id || `${selectedISO}_${customer.id}`,
      date: selectedISO,
      customerId: customer.id,
      amount: existing ? existing.amount : customer.litres,
      confirmed: !(existing?.confirmed ?? false),
    }));
  };

  // Toggle confirm strictly for all currently shown customers (active shift scope)
  const handleToggleSelectAll = () => {
    if (visibleCustomers.length === 0) return;
    setJustSaved(false);
    const nextConfirmed = !allVisibleConfirmed;
    const changedIds: string[] = [];

    setDraftEntries((prev) => {
      const next = { ...prev };
      visibleCustomers.forEach((customer) => {
        const existing = entryMap.get(customer.id);
        const currentConfirmed = existing?.confirmed ?? false;
        if (currentConfirmed !== nextConfirmed) {
          changedIds.push(customer.id);
        }
        next[customer.id] = {
          id: existing?.id || `${selectedISO}_${customer.id}`,
          date: selectedISO,
          customerId: customer.id,
          amount: existing ? existing.amount : customer.litres,
          confirmed: nextConfirmed,
        };
      });
      return next;
    });

    triggerRowFlash(changedIds.length > 0 ? changedIds : visibleCustomers.map((c) => c.id));
  };

  // Explicit manual Save Sheet commit
  const handleSaveSheet = async (): Promise<boolean> => {
    if (isSavingSheet) return false;
    setIsSavingSheet(true);
    try {
      const fullEntries: DailyFinanceEntry[] = customers.map((customer) => {
        const existing = entryMap.get(customer.id);
        return (
          existing || {
            id: `${selectedISO}_${customer.id}`,
            date: selectedISO,
            customerId: customer.id,
            amount: customer.litres,
            confirmed: false,
          }
        );
      });

      await updateDailyFinance(fullEntries, selectedISO);
      setDraftEntries({});
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);

      showSuccess(
        'Attendance sheet saved',
        `${summary.confirmedCount}/${summary.totalCustomers} confirmed · ${formatINNumber(
          summary.totalLitres,
          1
        )} L · ${formatINR(summary.totalValue, 0)}`
      );
      return true;
    } catch {
      showError('Could not save sheet', 'Please try again.');
      return false;
    } finally {
      setIsSavingSheet(false);
    }
  };

  const guardUnsaved = (action: () => void) => {
    if (hasUnsavedChanges) {
      setPendingNavAction(() => action);
    } else {
      action();
    }
  };

  const shiftSelectedDate = (days: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + days);
    if (toISODateLocal(next) > todayISO) return;
    guardUnsaved(() => setSelectedDate(next));
  };

  const openAddSheet = (defaultShift?: 'Morning' | 'Evening') => {
    setEditingCustomer(null);
    const resolvedShift =
      defaultShift || (shiftFilter === 'Evening' ? 'Evening' : 'Morning');
    setForm({ ...EMPTY_FORM, shift: resolvedShift });
    setFormErrors({});
    setSheetOpen(true);
  };

  const openEditSheet = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({
      firstName: customer.firstName,
      lastName: customer.lastName,
      address: customer.address || '',
      phone: customer.phone || '',
      email: customer.email || '',
      milkType: customer.milkType || 'Cow',
      litres: String(customer.litres ?? 1),
      price: String(customer.price ?? 60),
      shift: customer.shift || 'Morning',
    });
    setFormErrors({});
    setSheetOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<keyof CustomerFormState, string>> = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    const parsedLitres = parseFloat(form.litres);
    const parsedPrice = parseFloat(form.price);
    if (isNaN(parsedLitres) || parsedLitres <= 0) errs.litres = 'Enter valid litres';
    if (isNaN(parsedPrice) || parsedPrice <= 0) errs.price = 'Enter valid price in ₹';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (editingCustomer) {
      await updateCustomer(editingCustomer.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        milkType: form.milkType,
        litres: parsedLitres,
        price: parsedPrice,
        shift: form.shift,
      });
      showSuccess('Customer updated', `${form.firstName.trim()} ${form.lastName.trim()}`.trim());
    } else {
      const newCustomer: Customer = {
        id: Math.random().toString(36).substring(2, 11),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        milkType: form.milkType,
        litres: parsedLitres,
        price: parsedPrice,
        shift: form.shift,
      };
      await addCustomer(newCustomer);
      showSuccess('Customer added', `${newCustomer.firstName} ${newCustomer.lastName}`.trim());
    }
    setSheetOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteCustomer) return;
    const deletedId = confirmDeleteCustomer.id;
    await deleteCustomer(deletedId);
    setDraftEntries((prev) => {
      if (!(deletedId in prev)) return prev;
      const next = { ...prev };
      delete next[deletedId];
      return next;
    });
    showInfo(
      'Customer removed',
      `${confirmDeleteCustomer.firstName} ${confirmDeleteCustomer.lastName}`.trim()
    );
    setConfirmDeleteCustomer(null);
    setSheetOpen(false);
  };

  const getInitials = (c: Customer) => {
    const a = c.firstName?.[0] || '';
    const b = c.lastName?.[0] || c.firstName?.[1] || '';
    return (a + b).toUpperCase() || 'C';
  };

  const renderCustomerCard = (customer: Customer) => {
    const entry = entryMap.get(customer.id);
    const amount = entry ? entry.amount : customer.litres;
    const confirmed = entry?.confirmed ?? false;
    const rowTotal = amount * (customer.price || 0);
    const isFlashed = !!flashedRowIds[customer.id];
    const isBuffalo = customer.milkType === 'Buffalo';

    return (
      <div
        key={customer.id}
        className={cn(
          'rounded-[22px] bg-surface border p-3.5 transition-colors',
          confirmed ? 'border-clover/40' : 'border-line'
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openEditSheet(customer)}
            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span
              className={cn(
                'w-11 h-11 rounded-[15px] font-extrabold text-[14px] flex items-center justify-center shrink-0',
                isBuffalo ? 'bg-butter-soft text-butter-ink' : 'bg-sage text-forest'
              )}
            >
              {getInitials(customer)}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-ink truncate leading-snug">
                {customer.firstName} {customer.lastName}
              </p>
              <p className="text-[12px] font-semibold text-muted truncate mt-0.5 tabular-nums">
                {customer.milkType} ·{' '}
                <span
                  className={cn(
                    'font-extrabold transition-colors duration-300',
                    isFlashed ? 'text-clover' : 'text-ink'
                  )}
                >
                  {formatINR(rowTotal, 0)}
                </span>
              </p>
            </div>
          </button>

          {/* Confirm Circle */}
          <button
            type="button"
            onClick={() => handleToggleConfirm(customer)}
            aria-label={
              confirmed
                ? `Unconfirm ${customer.firstName}'s delivery`
                : `Confirm ${customer.firstName}'s delivery`
            }
            aria-pressed={confirmed}
            className="w-11 h-11 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <motion.span
              key={confirmed ? 'yes' : 'no'}
              initial={reduced ? false : confirmed ? { scale: 0.6 } : { scale: 0.9 }}
              animate={confirmed ? { scale: [0.6, 1.15, 1] } : { scale: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : confirmed
                  ? { duration: 0.28, times: [0, 0.55, 1], ease }
                  : springSnappy
              }
              className={cn(
                'w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors',
                confirmed
                  ? 'bg-clover border-clover text-white'
                  : 'bg-canvas border-line text-transparent'
              )}
            >
              <Check size={17} strokeWidth={2.8} />
            </motion.span>
          </button>
        </div>

        <div className="mt-3 pt-2.5 border-t border-line/70 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-muted tabular-nums">
            Rate {formatINR(customer.price || 0, 0)}/L · {customer.shift || 'Morning'}
          </span>
          <Stepper
            value={amount}
            onChange={(next) => handleQuantityChange(customer, next)}
            step={0.5}
            min={0}
            label={`${customer.firstName} litres`}
          />
        </div>
      </div>
    );
  };

  const renderShiftGroup = (
    shift: 'Morning' | 'Evening',
    list: Customer[],
    showHeading: boolean
  ) => {
    if (list.length === 0) return null;
    const confirmedInGroup = list.reduce(
      (sum, c) => sum + (entryMap.get(c.id)?.confirmed ? 1 : 0),
      0
    );
    const isMorning = shift === 'Morning';

    return (
      <section key={shift} aria-label={`${shift} shift customers`} className="space-y-2">
        {showHeading && (
          <div className="flex items-center justify-between gap-2 px-1 pt-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  'w-7 h-7 rounded-[10px] flex items-center justify-center shrink-0',
                  isMorning ? 'bg-butter-soft text-butter-ink' : 'bg-sage text-forest'
                )}
              >
                {isMorning ? (
                  <Sun size={15} strokeWidth={2.4} />
                ) : (
                  <Moon size={15} strokeWidth={2.4} />
                )}
              </span>
              <h2 className="text-[13px] font-extrabold text-ink tracking-[-0.01em] truncate">
                {shift} shift
              </h2>
            </div>
            <span className="text-[12px] font-bold text-muted tabular-nums whitespace-nowrap shrink-0">
              {confirmedInGroup}/{list.length} confirmed
            </span>
          </div>
        )}

        <AutoAnimateList className="space-y-2">
          {list.map((customer) => renderCustomerCard(customer))}
        </AutoAnimateList>
      </section>
    );
  };

  return (
    <>
      <PageShell bottomSpace="sticky">
        <PageHeader
          eyebrow="DAILY FINANCE"
          title="Milk intake attendance"
          onBack={() => guardUnsaved(onBack)}
          trailing={
            <Chip onClick={() => openAddSheet()} aria-label="Add customer">
              <Plus size={15} strokeWidth={2.6} className="text-forest" />
              <span>Add</span>
            </Chip>
          }
        />

        <div className="space-y-3">
          {/* Date Switcher Card */}
          <BentoCard
            variant="white"
            radius={24}
            delay={0.04}
            className="p-2 flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() => shiftSelectedDate(-1)}
              aria-label="Previous day"
              className="w-11 h-11 rounded-full bg-canvas border border-line text-ink flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <ChevronLeft size={18} strokeWidth={2.4} />
            </button>

            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              aria-label="Pick attendance date"
              className="flex-1 min-h-[44px] px-2 rounded-full inline-flex items-center justify-center gap-2 text-[14px] font-extrabold text-ink hover:bg-canvas transition-colors cursor-pointer truncate"
            >
              <Calendar size={16} strokeWidth={2.3} className="text-forest shrink-0" />
              <span className="truncate tabular-nums">{formattedDateLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => shiftSelectedDate(1)}
              disabled={isToday}
              aria-label="Next day"
              className="w-11 h-11 rounded-full bg-canvas border border-line text-ink flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-transform"
            >
              <ChevronRight size={18} strokeWidth={2.4} />
            </button>
          </BentoCard>

          {/* Forest Summary Card */}
          <BentoCard variant="forest" radius={28} delay={0.09} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                  Confirmed delivery
                </p>
                <div className="font-serif text-[28px] min-[375px]:text-[34px] font-bold tracking-[-0.03em] text-white leading-[1.08] mt-1">
                  <AnimatedNumber value={summary.totalLitres} decimals={1} />
                  <span className="text-[17px] min-[375px]:text-[19px] font-medium text-mint-text ml-1">
                    L
                  </span>
                </div>
              </div>

              <div className="text-right min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                  Total value
                </p>
                <div className="font-serif text-[22px] min-[375px]:text-[26px] font-bold tracking-[-0.02em] text-white leading-tight mt-1 truncate">
                  <AnimatedNumber value={summary.totalValue} decimals={0} prefix="₹" />
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3.5 border-t border-white/12 flex items-center justify-between gap-2 text-[13px]">
              <span className="font-bold text-butter tabular-nums truncate">
                {summary.confirmedCount} of {summary.totalCustomers} confirmed
              </span>
              <span
                className={cn(
                  'text-[12px] font-bold whitespace-nowrap shrink-0 tabular-nums',
                  hasUnsavedChanges ? 'text-butter' : 'text-mint-text'
                )}
              >
                {isSavingSheet
                  ? 'Saving...'
                  : hasUnsavedChanges
                  ? `${unsavedCount} unsaved ${unsavedCount === 1 ? 'change' : 'changes'}`
                  : 'All saved'}
              </span>
            </div>
          </BentoCard>

          {/* Shift Filter & Bulk Select All Controls */}
          {customers.length > 0 && (
            <div className="space-y-2 pt-0.5">
              <SegmentedControl<ShiftFilter>
                idPrefix="attendance-shift-filter"
                value={shiftFilter}
                onChange={setShiftFilter}
                options={[
                  { value: 'All', label: 'All' },
                  { value: 'Morning', label: 'Morning' },
                  { value: 'Evening', label: 'Evening' },
                ]}
              />

              {visibleCustomers.length > 0 && (
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[12px] font-bold text-muted tabular-nums truncate">
                    {shiftFilter === 'All'
                      ? `${visibleConfirmedCount} of ${visibleCustomers.length} shown confirmed`
                      : `${shiftFilter} · ${visibleConfirmedCount} of ${visibleCustomers.length} confirmed`}
                  </span>

                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    aria-pressed={allVisibleConfirmed}
                    aria-label={
                      allVisibleConfirmed
                        ? `Unselect all ${shiftFilter.toLowerCase()} customers`
                        : `Select all ${shiftFilter.toLowerCase()} customers`
                    }
                    className={cn(
                      'min-h-[44px] px-3.5 rounded-full text-[13px] font-extrabold inline-flex items-center gap-1.5 transition-colors active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0',
                      allVisibleConfirmed
                        ? 'bg-sage text-forest border border-forest/15'
                        : 'bg-surface text-ink border border-line hover:bg-canvas'
                    )}
                  >
                    {allVisibleConfirmed ? (
                      <CheckSquare size={16} strokeWidth={2.4} className="text-clover shrink-0" />
                    ) : (
                      <Square size={16} strokeWidth={2.3} className="text-muted shrink-0" />
                    )}
                    <span>{allVisibleConfirmed ? 'Unselect all' : 'Select all'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Customer List (Sorted & Grouped by Morning / Evening) */}
          {customers.length === 0 ? (
            <EmptyState
              icon={<Users size={24} strokeWidth={2.2} />}
              title="No customers yet"
              description="Add your daily milk customers to track litres delivered and monthly bills."
              actionLabel="Add your first customer"
              onAction={() => openAddSheet('Morning')}
              className="mt-2"
            />
          ) : visibleCustomers.length === 0 ? (
            <EmptyState
              icon={
                shiftFilter === 'Evening' ? (
                  <Moon size={24} strokeWidth={2.2} />
                ) : (
                  <Sun size={24} strokeWidth={2.2} />
                )
              }
              title={`No ${shiftFilter.toLowerCase()} customers`}
              description={`You do not have any customers assigned to the ${shiftFilter.toLowerCase()} delivery shift yet.`}
              actionLabel={`Add ${shiftFilter.toLowerCase()} customer`}
              onAction={() =>
                openAddSheet(shiftFilter === 'Evening' ? 'Evening' : 'Morning')
              }
              className="mt-2"
            />
          ) : shiftFilter === 'All' ? (
            <div className="space-y-3">
              {renderShiftGroup('Morning', morningCustomers, true)}
              {renderShiftGroup('Evening', eveningCustomers, true)}
            </div>
          ) : shiftFilter === 'Morning' ? (
            renderShiftGroup('Morning', morningCustomers, false)
          ) : (
            renderShiftGroup('Evening', eveningCustomers, false)
          )}
        </div>
      </PageShell>

      {/* Sticky Action Bar */}
      <StickyActionBar>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleSaveSheet()}
            disabled={isSavingSheet || customers.length === 0}
            className={cn(
              'flex-[1.45] min-h-[54px] px-4 rounded-full font-extrabold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap',
              hasUnsavedChanges
                ? 'bg-forest text-white shadow-bento-cta'
                : justSaved
                ? 'bg-clover text-white shadow-bento-cta'
                : 'bg-forest text-white shadow-bento-cta'
            )}
          >
            {justSaved ? (
              <Check size={18} strokeWidth={2.7} />
            ) : (
              <Save size={17} strokeWidth={2.4} />
            )}
            <span>
              {isSavingSheet
                ? 'Saving...'
                : justSaved
                ? 'Sheet saved'
                : hasUnsavedChanges
                ? `Save sheet (${unsavedCount})`
                : 'Save sheet'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => guardUnsaved(onNavigateToReports)}
            className="flex-1 min-h-[54px] px-4 rounded-full bg-surface border border-line text-ink font-extrabold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <FileSpreadsheet size={17} strokeWidth={2.3} />
            <span>Reports</span>
          </button>
        </div>
      </StickyActionBar>

      {/* Calendar Picker BottomSheet */}
      <BottomSheet
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        title="Choose attendance date"
        subtitle="Jump directly to any past day"
      >
        <div className="space-y-4">
          <Field
            label="Attendance date"
            type="date"
            max={todayISO}
            value={selectedISO}
            onChange={(e) => {
              if (!e.target.value) return;
              const [y, m, d] = e.target.value.split('-').map(Number);
              const nextDate = new Date(y, m - 1, d);
              setCalendarOpen(false);
              guardUnsaved(() => setSelectedDate(nextDate));
            }}
          />
          <button
            type="button"
            onClick={() => {
              setCalendarOpen(false);
              guardUnsaved(() => setSelectedDate(new Date()));
            }}
            className="w-full min-h-[52px] rounded-full bg-sage text-forest font-extrabold text-[14px] cursor-pointer active:scale-[0.98] transition-transform"
          >
            Jump to Today
          </button>
        </div>
      </BottomSheet>

      {/* Unsaved Changes Guard BottomSheet */}
      <BottomSheet
        open={!!pendingNavAction}
        onClose={() => setPendingNavAction(null)}
        title="Save attendance sheet?"
        subtitle={`You have ${unsavedCount} unsaved ${
          unsavedCount === 1 ? 'change' : 'changes'
        } for ${formattedDateLabel}.`}
      >
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={isSavingSheet}
            onClick={async () => {
              const action = pendingNavAction;
              const saved = await handleSaveSheet();
              if (saved) {
                setPendingNavAction(null);
                action?.();
              }
            }}
            className="w-full min-h-[54px] rounded-full bg-forest text-white font-extrabold text-[15px] shadow-bento-cta cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {isSavingSheet ? 'Saving...' : 'Save sheet & continue'}
          </button>
          <button
            type="button"
            onClick={() => {
              const action = pendingNavAction;
              setDraftEntries({});
              setPendingNavAction(null);
              action?.();
            }}
            className="w-full min-h-[50px] rounded-full bg-clay-soft text-clay font-bold text-[14px] cursor-pointer active:scale-[0.98] transition-transform"
          >
            Discard changes
          </button>
          <button
            type="button"
            onClick={() => setPendingNavAction(null)}
            className="w-full min-h-[48px] rounded-full bg-canvas border border-line text-ink font-bold text-[14px] cursor-pointer active:scale-[0.98] transition-transform"
          >
            Keep editing
          </button>
        </div>
      </BottomSheet>

      {/* Add / Edit Customer BottomSheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingCustomer ? 'Edit customer' : 'Add customer'}
        subtitle={
          editingCustomer
            ? 'Update customer rate, default litres, or delivery shift'
            : 'Create a recurring milk delivery profile'
        }
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="First name"
              value={form.firstName}
              onChange={(e) => {
                setForm({ ...form, firstName: e.target.value });
                setFormErrors((prev) => ({ ...prev, firstName: undefined }));
              }}
              placeholder="Ramesh"
              error={formErrors.firstName}
            />
            <Field
              label="Last name"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              placeholder="Patil"
            />
          </div>

          <Field
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Lane 4, Shivaji Nagar"
          />

          <Field
            label="Phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 98765 43210"
          />

          <div className="space-y-1.5">
            <span className="block text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
              Milk type
            </span>
            <SegmentedControl
              idPrefix="cust-milk-type"
              value={form.milkType}
              onChange={(milkType) => setForm({ ...form, milkType })}
              options={[
                { value: 'Cow', label: 'Cow milk' },
                { value: 'Buffalo', label: 'Buffalo milk' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Litres / day"
              type="number"
              inputMode="decimal"
              step="0.5"
              value={form.litres}
              onChange={(e) => {
                setForm({ ...form, litres: e.target.value });
                setFormErrors((prev) => ({ ...prev, litres: undefined }));
              }}
              placeholder="2.0"
              error={formErrors.litres}
            />
            <Field
              label="Price (₹ / L)"
              type="number"
              inputMode="decimal"
              step="0.5"
              value={form.price}
              onChange={(e) => {
                setForm({ ...form, price: e.target.value });
                setFormErrors((prev) => ({ ...prev, price: undefined }));
              }}
              placeholder="60"
              error={formErrors.price}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
              Delivery time
            </span>
            <SegmentedControl
              idPrefix="cust-delivery-time"
              value={form.shift}
              onChange={(shift) => setForm({ ...form, shift })}
              options={[
                { value: 'Morning', label: 'Morning' },
                { value: 'Evening', label: 'Evening' },
              ]}
            />
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              className="w-full min-h-[54px] rounded-full bg-forest text-white font-extrabold text-[15px] shadow-bento-cta cursor-pointer active:scale-[0.98] transition-transform"
            >
              {editingCustomer ? 'Save changes' : 'Save customer'}
            </button>

            {editingCustomer && (
              <button
                type="button"
                onClick={() => setConfirmDeleteCustomer(editingCustomer)}
                className="w-full min-h-[48px] rounded-full bg-clay-soft text-clay font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Trash2 size={16} strokeWidth={2.3} />
                <span>Delete customer</span>
              </button>
            )}
          </div>
        </form>
      </BottomSheet>

      {/* Delete Customer ConfirmSheet */}
      <ConfirmSheet
        open={!!confirmDeleteCustomer}
        onClose={() => setConfirmDeleteCustomer(null)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${confirmDeleteCustomer?.firstName || 'customer'}?`}
        description="This will also remove their daily finance records."
        confirmLabel="Delete customer"
      />
    </>
  );
}
