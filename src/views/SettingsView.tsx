import React, { useEffect, useState } from 'react';
import {
  BellRing,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  LogOut,
  RefreshCw,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import {
  BentoCard,
  BottomSheet,
  Chip,
  ConfirmSheet,
  Field,
  PageShell,
  Switch,
} from '../components/bento';
import { cn, formatINNumber } from '../lib/utils';

interface SettingsViewProps {
  onBack: () => void;
}

function format12Hour(time24: string): string {
  const [hStr, mStr] = (time24 || '06:00').split(':');
  const h = Number(hStr) || 0;
  const m = mStr || '00';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
}

export default function SettingsView({}: SettingsViewProps) {
  const {
    user,
    updateUserProfile,
    signOut,
    milkInward,
    expenses,
    customers,
    updatePassword,
    notificationSettings,
    updateNotificationSettings,
    requestNotificationPermission,
    sendTestNotification,
    isOnline,
    isSyncing,
    pendingSyncCount,
    lastSyncTimestamp,
    triggerSync,
  } = useApp();
  const { showSuccess, showError } = useToast();

  // Sheets & disclosures
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [timePickerShift, setTimePickerShift] = useState<'morning' | 'evening' | null>(null);
  const [moreRemindersOpen, setMoreRemindersOpen] = useState(false);
  const [syncSheetOpen, setSyncSheetOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [securitySheetOpen, setSecuritySheetOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [farmName, setFarmName] = useState(user?.farmName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setFarmName(user?.farmName || '');
    setEmail(user?.email || '');
    setPhone(user?.phone || '');
  }, [user]);

  const userInitial = (user?.name?.trim()?.[0] || 'D').toUpperCase();

  const hasNotificationSupport = typeof window !== 'undefined' && 'Notification' in window;
  const permission = hasNotificationSupport ? Notification.permission : 'denied';

  const formattedLastSync = lastSyncTimestamp
    ? new Date(lastSyncTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Not yet this session';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedFarm = farmName.trim();
    if (!trimmedName || !trimmedFarm) {
      showError('Missing details', 'Full name and farm name cannot be empty.');
      return;
    }
    setIsSavingProfile(true);
    try {
      await updateUserProfile({
        name: trimmedName,
        farmName: trimmedFarm,
        email: email.trim(),
        phone: phone.trim(),
      });
      showSuccess('Profile updated', 'Your farm profile details were saved.');
      setProfileSheetOpen(false);
    } catch {
      showError('Save failed', 'Could not update your profile. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setIsChangingPassword(true);
    const result = await updatePassword(currentPassword, newPassword);
    setIsChangingPassword(false);

    if (result.success) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecuritySheetOpen(false);
      showSuccess('Password updated', 'Your account login credentials were updated.');
    } else {
      setPasswordError(result.error || 'Could not update password.');
      showError('Update failed', result.error || 'Could not update password.');
    }
  };

  const handleTestReminder = async () => {
    const res = await sendTestNotification();
    setTestFeedback(res.message);
    window.setTimeout(() => setTestFeedback(null), 4000);
  };

  const handleExportExcel = async () => {
    const rows = milkInward.map((m) => [
      m.date,
      m.shift,
      m.litres,
      m.fat,
      m.snf,
      m.rate,
      m.totalAmount,
    ]);
    await exportToExcel(
      'Farm_Milk_Records',
      ['Date', 'Shift', 'Litres', 'Fat %', 'SNF', 'Rate (₹)', 'Total (₹)'],
      rows
    );
    setExportSheetOpen(false);
  };

  const handleExportPdf = async () => {
    const rows = milkInward.map((m) => [
      m.date,
      m.shift,
      formatINNumber(m.litres, 1),
      m.fat.toString(),
      m.snf.toString(),
      `₹${formatINNumber(m.rate, 2)}`,
      `₹${formatINNumber(m.totalAmount, 2)}`,
    ]);
    await exportToPdf(
      'Farm Milk Records',
      ['Date', 'Shift', 'Litres', 'Fat %', 'SNF', 'Rate (₹)', 'Total (₹)'],
      rows
    );
    setExportSheetOpen(false);
  };

  return (
    <>
      <PageShell bottomSpace="nav">
        <div className="space-y-4">
          <header className="pt-1">
            <h1 className="font-serif text-[32px] font-bold tracking-[-0.025em] text-ink leading-tight">
              Settings
            </h1>
          </header>

          {/* Forest Profile Card */}
          <BentoCard variant="forest" radius={28} delay={0.04} className="p-5">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-[18px] bg-butter text-ink font-serif font-bold text-[24px] flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-serif text-[21px] font-bold text-white leading-tight truncate">
                  {user?.name || 'Farmer'}
                </p>
                <p className="text-[13px] font-semibold text-mint-text truncate mt-0.5">
                  {user?.farmName || 'Green Pastures Dairy'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setProfileSheetOpen(true)}
              className="mt-4 w-full min-h-[44px] rounded-full border border-white/25 bg-white/8 hover:bg-white/14 text-white text-[13px] font-bold cursor-pointer active:scale-[0.98] transition-all"
            >
              Edit profile
            </button>
          </BentoCard>

          {/* White Shift Collection Reminders Card */}
          <BentoCard variant="white" radius={24} delay={0.1} className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-[19px] font-bold text-ink tracking-[-0.02em]">
                  Shift collection reminders
                </h2>
                <p className="text-[12px] font-medium text-muted mt-0.5">
                  Daily alerts for milk inward shifts
                </p>
              </div>
              <span className="w-10 h-10 rounded-[14px] bg-butter-soft text-butter-ink flex items-center justify-center shrink-0">
                <Clock size={18} strokeWidth={2.3} />
              </span>
            </div>

            <div className="divide-y divide-line">
              {/* Morning Row */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-ink">Morning shift</p>
                  <button
                    type="button"
                    onClick={() => setTimePickerShift('morning')}
                    className="mt-1 text-[13px] font-bold text-clover hover:underline cursor-pointer tabular-nums"
                  >
                    {format12Hour(notificationSettings.morningTime)} · Tap to change
                  </button>
                </div>
                <Switch
                  checked={notificationSettings.morningEnabled}
                  onChange={(checked) => updateNotificationSettings({ morningEnabled: checked })}
                  label="Toggle morning shift reminder"
                />
              </div>

              {/* Evening Row */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-ink">Evening shift</p>
                  <button
                    type="button"
                    onClick={() => setTimePickerShift('evening')}
                    className="mt-1 text-[13px] font-bold text-clover hover:underline cursor-pointer tabular-nums"
                  >
                    {format12Hour(notificationSettings.eveningTime)} · Tap to change
                  </button>
                </div>
                <Switch
                  checked={notificationSettings.eveningEnabled}
                  onChange={(checked) => updateNotificationSettings({ eveningEnabled: checked })}
                  label="Toggle evening shift reminder"
                />
              </div>
            </div>

            {permission !== 'granted' && (
              <button
                type="button"
                onClick={() => requestNotificationPermission()}
                className="w-full min-h-[44px] rounded-full bg-butter-soft text-butter-ink text-[13px] font-bold cursor-pointer"
              >
                Allow browser notifications
              </button>
            )}

            <button
              type="button"
              onClick={handleTestReminder}
              className="w-full min-h-[48px] rounded-full bg-sage text-forest text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <BellRing size={16} strokeWidth={2.3} />
              <span>Send test reminder now</span>
            </button>

            {testFeedback && (
              <p className="text-[12px] font-semibold text-forest bg-sage/50 rounded-[14px] px-3.5 py-2.5">
                {testFeedback}
              </p>
            )}

            {/* Expandable More Area */}
            <div className="pt-1 border-t border-line">
              <button
                type="button"
                onClick={() => setMoreRemindersOpen((v) => !v)}
                aria-expanded={moreRemindersOpen}
                className="w-full min-h-[44px] flex items-center justify-between text-[13px] font-bold text-muted hover:text-ink cursor-pointer"
              >
                <span>More reminder options</span>
                <ChevronDown
                  size={17}
                  strokeWidth={2.4}
                  className={cn(
                    'transition-transform duration-200',
                    moreRemindersOpen && 'rotate-180'
                  )}
                />
              </button>

              {moreRemindersOpen && (
                <div className="divide-y divide-line pt-1">
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-ink">Smart shift suppression</p>
                      <p className="text-[12px] font-medium text-muted">
                        Skip alerts if shift is already logged today
                      </p>
                    </div>
                    <Switch
                      checked={notificationSettings.smartCheckEnabled}
                      onChange={(checked) =>
                        updateNotificationSettings({ smartCheckEnabled: checked })
                      }
                      label="Toggle smart shift suppression"
                    />
                  </div>
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-start gap-2">
                      <Volume2 size={16} strokeWidth={2.3} className="text-forest mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[14px] font-bold text-ink">Audio chime</p>
                        <p className="text-[12px] font-medium text-muted">
                          Play a soft chime with shift alerts
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={notificationSettings.soundEnabled}
                      onChange={(checked) => updateNotificationSettings({ soundEnabled: checked })}
                      label="Toggle audio chime"
                    />
                  </div>
                </div>
              )}
            </div>
          </BentoCard>

          {/* Grouped List Card */}
          <BentoCard variant="white" radius={24} delay={0.16} className="overflow-hidden divide-y divide-line">
            <button
              type="button"
              onClick={() => setSyncSheetOpen(true)}
              className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-canvas/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
                  <Database size={18} strokeWidth={2.3} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-ink truncate">Offline and sync status</p>
                  <p className="text-[12px] font-medium text-muted truncate">
                    {!isOnline
                      ? 'Offline mode'
                      : pendingSyncCount > 0
                      ? `${pendingSyncCount} pending in queue`
                      : 'All records synced'}
                  </p>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={2.3} className="text-muted shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setExportSheetOpen(true)}
              className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-canvas/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
                  <Download size={18} strokeWidth={2.3} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-ink truncate">Export farm data</p>
                  <p className="text-[12px] font-medium text-muted truncate">
                    Download Excel or PDF backup
                  </p>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={2.3} className="text-muted shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPasswordError('');
                setSecuritySheetOpen(true);
              }}
              className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-canvas/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
                  <Lock size={18} strokeWidth={2.3} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-ink truncate">Privacy and security</p>
                  <p className="text-[12px] font-medium text-muted truncate">
                    Change account password
                  </p>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={2.3} className="text-muted shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSignOutConfirmOpen(true)}
              className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-clay-soft/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-[14px] bg-clay-soft text-clay flex items-center justify-center shrink-0">
                  <LogOut size={18} strokeWidth={2.3} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-clay truncate">Sign out</p>
                  <p className="text-[12px] font-medium text-muted truncate">
                    End session on this device
                  </p>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={2.3} className="text-clay shrink-0" />
            </button>
          </BentoCard>
        </div>
      </PageShell>

      {/* Edit Profile BottomSheet */}
      <BottomSheet
        open={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        title="Edit profile"
        subtitle="Update your name, dairy farm, and contact info"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Field
            label="Full name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Anand Shinde"
          />
          <Field
            label="Farm name"
            required
            value={farmName}
            onChange={(e) => setFarmName(e.target.value)}
            placeholder="Green Pastures Dairy"
          />
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
          <Field
            label="Phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
          <button
            type="submit"
            disabled={isSavingProfile}
            className="w-full min-h-[54px] rounded-full bg-forest text-white font-extrabold text-[15px] shadow-bento-cta disabled:opacity-60 cursor-pointer"
          >
            {isSavingProfile ? 'Saving...' : 'Save profile'}
          </button>
        </form>
      </BottomSheet>

      {/* Time Picker BottomSheet */}
      <BottomSheet
        open={!!timePickerShift}
        onClose={() => setTimePickerShift(null)}
        title={timePickerShift === 'morning' ? 'Morning shift time' : 'Evening shift time'}
        subtitle="Choose a quick preset or custom reminder time"
      >
        {timePickerShift && (
          <div className="space-y-4">
            <Field
              label="Reminder time"
              type="time"
              value={
                timePickerShift === 'morning'
                  ? notificationSettings.morningTime
                  : notificationSettings.eveningTime
              }
              onChange={(e) => {
                if (!e.target.value) return;
                updateNotificationSettings(
                  timePickerShift === 'morning'
                    ? { morningTime: e.target.value }
                    : { eveningTime: e.target.value }
                );
              }}
            />
            <div className="space-y-2">
              <span className="block text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                Quick presets
              </span>
              <div className="flex flex-wrap gap-2">
                {(timePickerShift === 'morning'
                  ? ['06:00', '06:30', '07:00']
                  : ['17:00', '17:30', '18:00']
                ).map((preset) => {
                  const current =
                    timePickerShift === 'morning'
                      ? notificationSettings.morningTime
                      : notificationSettings.eveningTime;
                  return (
                    <Chip
                      key={preset}
                      active={current === preset}
                      onClick={() =>
                        updateNotificationSettings(
                          timePickerShift === 'morning'
                            ? { morningTime: preset }
                            : { eveningTime: preset }
                        )
                      }
                    >
                      {format12Hour(preset)}
                    </Chip>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTimePickerShift(null)}
              className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Offline & Sync Status BottomSheet */}
      <BottomSheet
        open={syncSheetOpen}
        onClose={() => setSyncSheetOpen(false)}
        title="Offline and sync status"
        subtitle="Local IndexedDB tables and cloud outbox"
      >
        <div className="space-y-4">
          <div
            className={cn(
              'p-4 rounded-[20px] border flex items-start gap-3 text-[13px]',
              !isOnline || pendingSyncCount > 0
                ? 'bg-butter-soft border-butter/35 text-butter-ink'
                : 'bg-sage/70 border-sage text-ink'
            )}
          >
            {!isOnline ? (
              <WifiOff size={18} strokeWidth={2.3} className="shrink-0 mt-0.5" />
            ) : (
              <Wifi size={18} strokeWidth={2.3} className="text-forest shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-extrabold">
                {!isOnline
                  ? 'Device is offline'
                  : pendingSyncCount > 0
                  ? `${pendingSyncCount} pending change(s) queued`
                  : 'Connected and synchronized'}
              </p>
              <p className="text-[12px] mt-0.5 opacity-85 tabular-nums">
                Last sync: {formattedLastSync}
              </p>
            </div>
          </div>

          <div className="rounded-[20px] bg-canvas border border-line p-4 space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-muted">Milk Inward Logs</span>
              <span className="font-extrabold text-ink tabular-nums">{milkInward.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-muted">Customer Records</span>
              <span className="font-extrabold text-ink tabular-nums">{customers.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-muted">Farm Expenses</span>
              <span className="font-extrabold text-ink tabular-nums">{expenses.length}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-line">
              <span className="font-semibold text-muted">Pending Outbox Queue</span>
              <span className="font-extrabold text-clover tabular-nums">{pendingSyncCount}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => triggerSync()}
            disabled={isSyncing || !isOnline}
            className="w-full min-h-[54px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw size={16} strokeWidth={2.3} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Now with Cloud'}</span>
          </button>
        </div>
      </BottomSheet>

      {/* Export Farm Data BottomSheet */}
      <BottomSheet
        open={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title="Export farm data"
        subtitle="Download your recorded milk inward collection logs"
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleExportExcel}
            className="w-full min-h-[54px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet size={17} strokeWidth={2.3} />
            <span>Export as Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="w-full min-h-[54px] rounded-full bg-surface border border-line text-ink font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileText size={17} strokeWidth={2.3} />
            <span>Export as PDF</span>
          </button>
        </div>
      </BottomSheet>

      {/* Privacy & Security (Change Password) BottomSheet */}
      <BottomSheet
        open={securitySheetOpen}
        onClose={() => setSecuritySheetOpen(false)}
        title="Change password"
        subtitle="Update your DairyFlow login credentials"
      >
        <form onSubmit={handleChangePassword} noValidate className="space-y-4">
          {passwordError && (
            <p
              role="alert"
              className="p-3.5 rounded-[18px] bg-clay-soft text-clay text-[13px] font-bold"
            >
              {passwordError}
            </p>
          )}
          <Field
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
          />
          <Field
            label="New password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
          <Field
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
          />
          <button
            type="submit"
            disabled={isChangingPassword}
            className="w-full min-h-[54px] rounded-full bg-forest text-white font-extrabold text-[15px] shadow-bento-cta disabled:opacity-60 cursor-pointer"
          >
            {isChangingPassword ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </BottomSheet>

      {/* Sign Out ConfirmSheet */}
      <ConfirmSheet
        open={signOutConfirmOpen}
        onClose={() => setSignOutConfirmOpen(false)}
        onConfirm={signOut}
        title="Sign out of DairyFlow?"
        description="Make sure any pending offline entries are synced before signing out."
        confirmLabel="Sign out"
      />
    </>
  );
}
