import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  Download,
  Droplet,
  Edit2,
  FileSpreadsheet,
  FileText,
  History,
  ScanLine,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { MilkInwardEntry } from '../types';
import { apiFetch } from '../utils/api';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import DateRangeSelector, {
  DateFilterMode,
  getDateRangeDetails,
  isDateInRange,
} from '../components/DateRangeSelector';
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
  StickyActionBar,
} from '../components/bento';
import { cn, formatINNumber, formatINR, toISODateLocal } from '../lib/utils';

interface MilkInwardViewProps {
  onBack: () => void;
  onOpenSettings?: () => void;
  initialShift?: 'Morning' | 'Evening';
}

interface EntryErrors {
  litres?: string;
  rate?: string;
  duplicate?: string;
}

export default function MilkInwardView({
  onBack,
  initialShift,
}: MilkInwardViewProps) {
  const {
    addMilkInward,
    updateMilkInward,
    deleteMilkInward,
    milkInward,
    token,
    isOnline,
    pendingSyncCount,
  } = useApp();
  const { showSuccess, showError, showInfo } = useToast();
  const reduced = useReducedMotion() ?? false;

  const defaultShift: 'Morning' | 'Evening' =
    initialShift || (new Date().getHours() >= 13 ? 'Evening' : 'Morning');

  const [showHistory, setShowHistory] = useState(false);
  const [entryDate, setEntryDate] = useState<string>(() => toISODateLocal(new Date()));
  const [formData, setFormData] = useState({
    shift: defaultShift,
    litres: '',
    rate: '',
    temp: '',
    fat: '',
    snf: '',
  });
  const [errors, setErrors] = useState<EntryErrors>({});
  const [isScanning, setIsScanning] = useState(false);
  const [pulseTotal, setPulseTotal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History report state
  const [shiftFilter, setShiftFilter] = useState<'All' | 'Morning' | 'Evening'>('All');
  const [filterMode, setFilterMode] = useState<DateFilterMode>('month');
  const [rangeDate, setRangeDate] = useState<Date>(() => new Date());
  const [rangeSheetOpen, setRangeSheetOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MilkInwardEntry | null>(null);
  const [editTarget, setEditTarget] = useState<MilkInwardEntry | null>(null);
  const [editForm, setEditForm] = useState({
    litres: '',
    rate: '',
    temp: '',
    fat: '',
    snf: '',
    shift: 'Morning' as 'Morning' | 'Evening',
  });

  const [editError, setEditError] = useState('');

  useEffect(() => {
    if (initialShift) {
      setFormData((prev) => ({ ...prev, shift: initialShift }));
    }
  }, [initialShift]);

  const updateFatOrSnf = (field: 'fat' | 'snf', value: string) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      const fatVal = parseFloat(next.fat);
      const snfVal = parseFloat(next.snf);
      if (!isNaN(fatVal) && !isNaN(snfVal) && fatVal > 0 && snfVal > 0) {
        next.rate = (fatVal * 3.5 + snfVal * 3.5).toFixed(2);
      }
      return next;
    });
  };

  const totalAmount = (parseFloat(formData.litres) || 0) * (parseFloat(formData.rate) || 0);

  const isDuplicateShift = useMemo(
    () => milkInward.some((m) => m.date === entryDate && m.shift === formData.shift),
    [milkInward, entryDate, formData.shift]
  );

  const dateRange = useMemo(
    () => getDateRangeDetails(filterMode, rangeDate),
    [filterMode, rangeDate]
  );

  const filteredLogs = useMemo(() => {
    return milkInward
      .filter((entry) => isDateInRange(entry.date, dateRange))
      .filter((entry) => (shiftFilter === 'All' ? true : entry.shift === shiftFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [milkInward, dateRange, shiftFilter]);

  const reportSummary = useMemo(() => {
    const totalValue = filteredLogs.reduce((sum, e) => sum + (e.totalAmount || 0), 0);
    const totalLitres = filteredLogs.reduce((sum, e) => sum + (e.litres || 0), 0);
    return { totalValue, totalLitres };
  }, [filteredLogs]);

  const handleReceiptScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const base64Data = reader.result as string;
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }

          const res = await apiFetch('/api/scan-receipt', {
            method: 'POST',
            headers,
            body: JSON.stringify({ imageBase64: base64Data }),
          });

          if (res.ok) {
            const data = await res.json();
            const quantity = data.totalQuantity || 0;
            const amt = data.totalAmount || 0;
            const computedRate = quantity > 0 ? (amt / quantity).toFixed(2) : '';

            setFormData((prev) => ({
              ...prev,
              litres: quantity ? quantity.toString() : prev.litres,
              fat: data.avgFat ? data.avgFat.toString() : prev.fat,
              snf: data.avgSnf ? data.avgSnf.toString() : prev.snf,
              rate: computedRate || prev.rate,
            }));
            setErrors({});
            showSuccess('Receipt scanned', 'Milk collection figures filled automatically.');
          } else {
            showError('Scan failed', 'Could not extract figures from the receipt.');
          }
        } finally {
          setIsScanning(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setIsScanning(false);
      showError('Scan error', 'There was a problem reading the image.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: EntryErrors = {};

    const litresVal = parseFloat(formData.litres);
    const rateVal = parseFloat(formData.rate);

    if (isNaN(litresVal) || litresVal <= 0) {
      nextErrors.litres = 'Enter milk quantity in litres';
    }
    if (isNaN(rateVal) || rateVal <= 0) {
      nextErrors.rate = 'Enter rate per litre in ₹';
    }
    if (isDuplicateShift) {
      nextErrors.duplicate = `${formData.shift} shift is already logged for ${entryDate}. Edit it in History.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.duplicate) {
        showError('Duplicate shift entry', nextErrors.duplicate);
      }
      return;
    }

    const entry: MilkInwardEntry = {
      id: Math.random().toString(36).substring(2, 11),
      date: entryDate,
      shift: formData.shift,
      litres: litresVal,
      temp: parseFloat(formData.temp) || 0,
      snf: parseFloat(formData.snf) || 0,
      rate: rateVal,
      fat: parseFloat(formData.fat) || 0,
      totalAmount: litresVal * rateVal,
    };

    addMilkInward(entry);
    setPulseTotal(true);
    window.setTimeout(() => setPulseTotal(false), 550);

    setFormData((prev) => ({
      ...prev,
      litres: '',
      rate: '',
      temp: '',
      fat: '',
      snf: '',
    }));
    setErrors({});

    showSuccess(
      'Milk entry saved',
      `${entry.shift} · ${formatINNumber(entry.litres, 1)} L · ${formatINR(entry.totalAmount, 2)}${
        !isOnline ? ' (Cached offline)' : ''
      }`,
      { iconType: 'milk' }
    );
  };

  const openEditModal = (entry: MilkInwardEntry) => {
    setEditTarget(entry);
    setEditError('');
    setEditForm({
      litres: String(entry.litres),
      rate: String(entry.rate),
      temp: String(entry.temp),
      fat: String(entry.fat),
      snf: String(entry.snf),
      shift: entry.shift,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const litres = parseFloat(editForm.litres);
    const rate = parseFloat(editForm.rate);
    if (isNaN(litres) || litres <= 0 || isNaN(rate) || rate <= 0) {
      setEditError('Litres and Rate per litre must be greater than 0.');
      return;
    }
    const total = litres * rate;
    await updateMilkInward(editTarget.id, {
      litres,
      rate,
      temp: parseFloat(editForm.temp) || 0,
      fat: parseFloat(editForm.fat) || 0,
      snf: parseFloat(editForm.snf) || 0,
      shift: editForm.shift,
      totalAmount: total,
    });
    showSuccess(
      'Milk entry updated',
      `${editForm.shift} · ${formatINNumber(litres, 1)} L · ${formatINR(total, 2)}`,
      { iconType: 'milk' }
    );
    setEditTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteMilkInward(deleteTarget.id);
    showInfo('Milk entry deleted', `${deleteTarget.shift} shift on ${deleteTarget.date}`);
    setDeleteTarget(null);
  };

  const getExportRows = () =>
    filteredLogs.map((entry) => [
      entry.date,
      entry.shift,
      formatINNumber(entry.litres, 1),
      entry.fat,
      entry.snf,
      `₹${formatINNumber(entry.rate, 2)}`,
      `₹${formatINNumber(entry.totalAmount, 2)}`,
    ]);

  const handleExportPdf = async () => {
    await exportToPdf(
      `Milk Inward (${dateRange.displayLabel})`,
      ['Date', 'Shift', 'Litres', 'Fat %', 'SNF', 'Rate (₹)', 'Total (₹)'],
      getExportRows()
    );
    setExportSheetOpen(false);
  };

  const handleExportExcel = async () => {
    await exportToExcel(
      `Milk Inward (${dateRange.displayLabel})`,
      ['Date', 'Shift', 'Litres', 'Fat %', 'SNF', 'Rate (₹)', 'Total (₹)'],
      getExportRows()
    );
    setExportSheetOpen(false);
  };

  const formatEntryDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  /* ========================================================================
     8.4 MILK INWARD REPORT (History View)
     ======================================================================== */
  if (showHistory) {
    return (
      <>
        <PageShell bottomSpace="none">
          <PageHeader
            eyebrow="MILK INWARD REPORT"
            title="Historical logs"
            onBack={() => setShowHistory(false)}
            backLabel="Back to milk inward entry"
            trailing={
              <button
                type="button"
                onClick={() => setExportSheetOpen(true)}
                aria-label="Export milk inward logs"
                className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <Download size={19} strokeWidth={2.3} />
              </button>
            }
          />

          <div className="space-y-4">
            {/* Forest Summary Card */}
            <BentoCard variant="forest" radius={28} delay={0.04} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                    Total amount
                  </p>
                  <div className="font-serif text-[32px] font-bold tracking-[-0.03em] text-white leading-[1.1] mt-1">
                    <AnimatedNumber value={reportSummary.totalValue} decimals={0} prefix="₹" />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                    Litres
                  </p>
                  <div className="font-serif text-[26px] font-bold tracking-[-0.02em] text-butter leading-tight mt-1">
                    <AnimatedNumber value={reportSummary.totalLitres} decimals={1} suffix=" L" />
                  </div>
                </div>
              </div>
              <p className="text-[12px] font-semibold text-mint-text mt-3 pt-3 border-t border-white/12">
                {dateRange.displayLabel} · {filteredLogs.length}{' '}
                {filteredLogs.length === 1 ? 'record' : 'records'}
              </p>
            </BentoCard>

            {/* Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {(['All', 'Morning', 'Evening'] as const).map((shift) => (
                <Chip
                  key={shift}
                  active={shiftFilter === shift}
                  onClick={() => setShiftFilter(shift)}
                >
                  {shift}
                </Chip>
              ))}
              <Chip onClick={() => setRangeSheetOpen(true)}>
                <Calendar size={14} strokeWidth={2.3} />
                <span>{dateRange.displayLabel}</span>
              </Chip>
            </div>

            {/* Historical Log Cards */}
            {filteredLogs.length === 0 ? (
              <EmptyState
                icon={<Droplet size={24} strokeWidth={2.2} />}
                title="No records found"
                description={`No milk inward entries logged for ${dateRange.displayLabel}.`}
                actionLabel="Log milk inward"
                onAction={() => setShowHistory(false)}
              />
            ) : (
              <AutoAnimateList className="space-y-3">
                {filteredLogs.map((entry) => {
                  const isMorning = entry.shift === 'Morning';
                  return (
                    <div
                      key={entry.id}
                      className="rounded-[24px] bg-surface border border-line p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-ink tabular-nums">
                              {formatEntryDate(entry.date)}
                            </span>
                            <span
                              className={cn(
                                'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold',
                                isMorning
                                  ? 'bg-sage text-forest'
                                  : 'bg-butter-soft text-butter-ink'
                              )}
                            >
                              {entry.shift}
                            </span>
                            {entry._synced === false && (
                              <span className="text-[11px] font-bold text-butter-ink">
                                Pending sync
                              </span>
                            )}
                          </div>
                          <p className="font-serif text-[24px] font-bold tracking-[-0.02em] text-forest tabular-nums mt-1 leading-tight">
                            {formatINR(entry.totalAmount, 2)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 -mr-1 -mt-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            aria-label={`Edit ${entry.shift} entry on ${entry.date}`}
                            className="w-11 h-11 rounded-full text-muted hover:text-ink hover:bg-canvas flex items-center justify-center cursor-pointer"
                          >
                            <Edit2 size={17} strokeWidth={2.3} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(entry)}
                            aria-label={`Delete ${entry.shift} entry on ${entry.date}`}
                            className="w-11 h-11 rounded-full text-clay hover:bg-clay-soft flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={17} strokeWidth={2.3} />
                          </button>
                        </div>
                      </div>

                      {/* 5-Column Metric Strip */}
                      <div className="grid grid-cols-5 gap-1 mt-3 pt-3 border-t border-line text-center">
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-muted">
                            Litres
                          </p>
                          <p className="text-[12px] min-[375px]:text-[13px] font-extrabold text-ink tabular-nums mt-0.5 truncate">
                            {formatINNumber(entry.litres, 1)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-muted">
                            Temp
                          </p>
                          <p className="text-[12px] min-[375px]:text-[13px] font-extrabold text-ink tabular-nums mt-0.5 truncate">
                            {formatINNumber(entry.temp, 1)}°
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-muted">
                            Fat
                          </p>
                          <p className="text-[12px] min-[375px]:text-[13px] font-extrabold text-ink tabular-nums mt-0.5 truncate">
                            {formatINNumber(entry.fat, 1)}%
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-muted">
                            SNF
                          </p>
                          <p className="text-[12px] min-[375px]:text-[13px] font-extrabold text-ink tabular-nums mt-0.5 truncate">
                            {formatINNumber(entry.snf, 1)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-muted">
                            Rate
                          </p>
                          <p className="text-[12px] min-[375px]:text-[13px] font-extrabold text-ink tabular-nums mt-0.5 truncate">
                            ₹{formatINNumber(entry.rate, 0)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </AutoAnimateList>
            )}
          </div>
        </PageShell>

        {/* Date Range BottomSheet */}
        <BottomSheet
          open={rangeSheetOpen}
          onClose={() => setRangeSheetOpen(false)}
          title="Filter date range"
          subtitle="Choose day, week, month, or year"
        >
          <div className="space-y-4">
            <DateRangeSelector
              mode={filterMode}
              onModeChange={setFilterMode}
              currentDate={rangeDate}
              onDateChange={setRangeDate}
            />
            <button
              type="button"
              onClick={() => setRangeSheetOpen(false)}
              className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
            >
              Done
            </button>
          </div>
        </BottomSheet>

        {/* Export BottomSheet */}
        <BottomSheet
          open={exportSheetOpen}
          onClose={() => setExportSheetOpen(false)}
          title="Export inward logs"
          subtitle={`${dateRange.displayLabel} · ${filteredLogs.length} entries`}
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportPdf}
              className="w-full min-h-[54px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText size={17} strokeWidth={2.3} />
              <span>Export as PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="w-full min-h-[54px] rounded-full bg-surface border border-line text-ink font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet size={17} strokeWidth={2.3} />
              <span>Export as Excel (.xlsx)</span>
            </button>
          </div>
        </BottomSheet>

        {/* Edit Entry BottomSheet */}
        <BottomSheet
          open={!!editTarget}
          onClose={() => setEditTarget(null)}
          title="Edit milk entry"
          subtitle={editTarget ? `${formatEntryDate(editTarget.date)} · ${editTarget.shift}` : undefined}
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {editError && (
              <p role="alert" className="p-3 rounded-[16px] bg-clay-soft text-clay text-[12px] font-bold">
                {editError}
              </p>
            )}
            <SegmentedControl
              idPrefix="edit-inward-shift"
              value={editForm.shift}
              onChange={(shift) => setEditForm({ ...editForm, shift })}
              options={[
                { value: 'Morning', label: 'Morning' },
                { value: 'Evening', label: 'Evening' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Milk (litres)"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={editForm.litres}
                onChange={(e) => setEditForm({ ...editForm, litres: e.target.value })}
              />
              <Field
                label="Rate (₹ / L)"
                type="number"
                inputMode="decimal"
                step="0.01"
                value={editForm.rate}
                onChange={(e) => setEditForm({ ...editForm, rate: e.target.value })}
              />
              <Field
                label="Temp (°C)"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={editForm.temp}
                onChange={(e) => setEditForm({ ...editForm, temp: e.target.value })}
              />
              <Field
                label="Fat (%)"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={editForm.fat}
                onChange={(e) => setEditForm({ ...editForm, fat: e.target.value })}
              />
              <Field
                label="SNF"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={editForm.snf}
                onChange={(e) => setEditForm({ ...editForm, snf: e.target.value })}
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[54px] rounded-full bg-clover text-white font-extrabold text-[15px] shadow-bento-cta cursor-pointer"
            >
              Save changes
            </button>
          </form>
        </BottomSheet>

        {/* Delete ConfirmSheet */}
        <ConfirmSheet
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Delete milk entry?"
          description={
            deleteTarget
              ? `Remove the ${deleteTarget.shift} shift log (${formatINNumber(
                  deleteTarget.litres,
                  1
                )} L) from ${formatEntryDate(deleteTarget.date)}?`
              : ''
          }
          confirmLabel="Delete entry"
        />
      </>
    );
  }

  /* ========================================================================
     8.3 MILK INWARD (Entry View)
     ======================================================================== */
  return (
    <>
      <PageShell bottomSpace="sticky">
        <PageHeader
          title="Milk inward"
          subtitle="Record daily milk collection"
          onBack={onBack}
          trailing={
            <Chip onClick={() => setShowHistory(true)}>
              <History size={15} strokeWidth={2.3} />
              <span>History</span>
            </Chip>
          }
        />

        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={fileInputRef}
          onChange={handleReceiptScan}
          className="hidden"
        />

        <form id="milk-inward-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Recording Date */}
          <Field
            label="Recording date"
            type="date"
            value={entryDate}
            onChange={(e) => {
              if (!e.target.value) return;
              setEntryDate(e.target.value);
              setErrors((prev) => ({ ...prev, duplicate: undefined }));
            }}
          />

          {/* Shift Segmented Control */}
          <SegmentedControl
            idPrefix="inward-shift"
            value={formData.shift}
            onChange={(shift) => {
              setFormData((prev) => ({ ...prev, shift }));
              setErrors((prev) => ({ ...prev, duplicate: undefined }));
            }}
            options={[
              { value: 'Morning', label: 'Morning' },
              { value: 'Evening', label: 'Evening' },
            ]}
          />

          {/* Dashed Receipt Scan Card */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanning}
            className="relative overflow-hidden w-full min-h-[60px] rounded-[20px] border-2 border-dashed border-clover/50 bg-sage/40 px-4 py-3.5 flex items-center justify-center gap-2.5 text-forest font-extrabold text-[14px] cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-90"
          >
            {isScanning && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-clover/65 bento-scan-beam"
              />
            )}
            <ScanLine size={19} strokeWidth={2.4} className="text-clover shrink-0" />
            <span>{isScanning ? 'SCANNING…' : 'Scan receipt · auto-fill'}</span>
          </button>

          {/* 2-Column Numeric Grid + Live Total Amount Tile */}
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Milk (litres)"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="0.0"
              value={formData.litres}
              onChange={(e) => {
                setFormData({ ...formData, litres: e.target.value });
                setErrors((prev) => ({ ...prev, litres: undefined }));
              }}
              error={errors.litres}
            />
            <Field
              label="Temp (°C)"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="0.0"
              value={formData.temp}
              onChange={(e) => setFormData({ ...formData, temp: e.target.value })}
            />
            <Field
              label="Fat (%)"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="0.0"
              value={formData.fat}
              onChange={(e) => updateFatOrSnf('fat', e.target.value)}
            />
            <Field
              label="SNF"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="0.0"
              value={formData.snf}
              onChange={(e) => updateFatOrSnf('snf', e.target.value)}
            />
            <Field
              label="Rate per litre (₹)"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0.00"
              value={formData.rate}
              onChange={(e) => {
                setFormData({ ...formData, rate: e.target.value });
                setErrors((prev) => ({ ...prev, rate: undefined }));
              }}
              error={errors.rate}
            />

            {/* Live-Computed Forest Total Amount Tile */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                Total amount
              </span>
              <motion.div
                animate={
                  !reduced && pulseTotal ? { scale: [1, 1.05, 1] } : { scale: 1 }
                }
                transition={{ duration: 0.45 }}
                className="h-[52px] rounded-[18px] bg-forest text-white px-4 flex items-center justify-between"
              >
                <span className="font-serif text-[20px] font-bold tracking-[-0.02em] tabular-nums truncate">
                  {formatINR(totalAmount, 2)}
                </span>
              </motion.div>
            </div>
          </div>

          {(errors.duplicate || isDuplicateShift) && (
            <p role="alert" className="text-[12px] font-semibold text-clay leading-snug">
              {errors.duplicate ||
                `${formData.shift} shift is already logged for this date. View or edit it in History.`}
            </p>
          )}

          {/* Conditional Offline Caching Note */}
          {(!isOnline || pendingSyncCount > 0) && (
            <div className="rounded-[20px] bg-butter-soft border border-butter/35 p-3.5 flex items-start gap-2.5 text-[12px] font-semibold text-butter-ink leading-relaxed">
              <WifiOff size={16} strokeWidth={2.4} className="shrink-0 mt-0.5" />
              <p>Offline caching active — entries sync when you&apos;re back online</p>
            </div>
          )}
        </form>
      </PageShell>

      <StickyActionBar>
        <button
          type="submit"
          form="milk-inward-form"
          disabled={isDuplicateShift}
          className="w-full min-h-[54px] rounded-full bg-clover text-white font-extrabold text-[15px] shadow-bento-cta disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-transform"
        >
          {isDuplicateShift
            ? `${formData.shift} entry already saved`
            : `Save ${formData.shift.toLowerCase()} entry`}
        </button>
      </StickyActionBar>
    </>
  );
}
