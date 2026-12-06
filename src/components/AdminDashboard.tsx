import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  BookUser,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileImage,
  FileUp,
  Gift,
  Inbox,
  Layers,
  Link2,
  LogOut,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Star,
  Store,
  X,
  Zap,
} from 'lucide-react';
import { getTodayISO } from '../data/seedData';
import { exportBookingsToCsv } from '../lib/csvExport';
import { calculateBookingProfit, formatMarginPercent } from '../lib/profit';
import {
  buildCustomerAutoWhatsAppUrl,
  buildShopDispatchWhatsAppUrl,
  buildStaffDispatchWhatsAppUrl,
  formatDisplayDate,
  formatINR,
  parseWhatsAppBookingMessage,
} from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  ADMIN_PIN,
  BookingRecord,
  BookingStatus,
  isValidSixDigitPin,
  normalizeSixDigitPin,
} from '../types';
import { AdminApkGuideModal } from './AdminApkGuideModal';
import { AdminCustomersPanel } from './AdminCustomersPanel';
import { AdminPartnerReferralsPanel } from './AdminPartnerReferralsPanel';
import { AdminPartnersControlPanel } from './AdminPartnersControlPanel';
import { AdminServicesPanel } from './AdminServiceStaffPanels';
import { AdminSettingsPanel } from './AdminSettingsPanel';
import { BrandLogoMark } from './BrandLogo';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'catalog'
  | 'partners'
  | 'referrals'
  | 'customers'
  | 'settings';

type BookingFilter = 'All' | BookingStatus | 'Urgent';

const ALL_STATUSES: BookingStatus[] = ['Pending', 'Assigned', 'Completed', 'Cancelled'];

interface AdminDashboardProps {
  onBackToPortal: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToPortal }) => {
  const {
    bookings,
    categories,
    customers,
    services,
    staff,
    shops,
    partnerReferralCodes,
    appSettings,
    importBookingFromWhatsApp,
    updateBookingStatus,
    assignBookingStaff,
    assignBookingShop,
    attachBookingReport,
    sendBookingReminder,
    pushToast,
  } = useQuickCareStore();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('quickcare_admin_auth') === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportMonth, setExportMonth] = useState<string>('ALL');
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [apkGuideOpen, setApkGuideOpen] = useState(false);

  // WhatsApp Booking Import Modal state
  const [waImportOpen, setWaImportOpen] = useState(false);
  const [waImportText, setWaImportText] = useState('');
  const [waImportError, setWaImportError] = useState('');

  // Report Upload Modal state
  const [reportModalBooking, setReportModalBooking] = useState<BookingRecord | null>(null);
  const [reportUrlInput, setReportUrlInput] = useState('');
  const [reportNameInput, setReportNameInput] = useState('');

  const waImportPreview = useMemo(() => {
    const trimmed = waImportText.trim();
    if (trimmed.length < 12) return null;
    const parsed = parseWhatsAppBookingMessage(trimmed, services);
    if (!parsed.ok) return parsed;
    const isDuplicate = bookings.some(
      (b) => b.id.trim().toUpperCase() === parsed.data.id.trim().toUpperCase()
    );
    return { ...parsed, isDuplicate };
  }, [waImportText, services, bookings]);

  const handleOpenWaImport = () => {
    setWaImportText('');
    setWaImportError('');
    setWaImportOpen(true);
  };

  const handleConfirmWaImport = (e: React.FormEvent) => {
    e.preventDefault();
    setWaImportError('');
    const result = importBookingFromWhatsApp(waImportText);
    if (!result.ok) {
      setWaImportError(result.error || 'Unable to import WhatsApp booking.');
      return;
    }
    setWaImportOpen(false);
    setWaImportText('');
    setWaImportError('');
    setBookingFilter('All');
    setSearchQuery('');
  };

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    months.add(getTodayISO().slice(0, 7));
    for (const b of bookings) {
      if (b.date && b.date.length >= 7) {
        months.add(b.date.slice(0, 7));
      }
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [bookings]);

  const handleExportCsv = () => {
    const { count, filename } = exportBookingsToCsv(
      bookings,
      services,
      categories,
      exportMonth
    );
    pushToast(
      `CSV Report Exported (${count} rows)`,
      `Downloaded ${filename} — ready for Excel / Google Sheets`,
      'teal'
    );
  };

  // Comprehensive Overview & Finance Metrics
  const metrics = useMemo(() => {
    const today = getTodayISO();
    const monthPrefix = today.slice(0, 7);

    const total = bookings.length;
    const pending = bookings.filter((b) => b.status === 'Pending').length;
    const assigned = bookings.filter((b) => b.status === 'Assigned').length;
    const activeJobs = pending + assigned;
    const urgentActive = bookings.filter(
      (b) => b.isExpressUrgent && b.status !== 'Completed' && b.status !== 'Cancelled'
    ).length;

    const completedList = bookings.filter((b) => b.status === 'Completed');
    const completed = completedList.length;

    const nonCancelled = bookings.filter((b) => b.status !== 'Cancelled');
    const totalRevenue = nonCancelled.reduce((sum, b) => sum + b.totalAmount, 0);

    let totalVendorPayouts = 0;
    let totalNetProfit = 0;
    let completedRevenue = 0;
    let completedBaseCost = 0;
    let completedNetProfit = 0;
    let todayNetProfit = 0;
    let monthNetProfit = 0;

    for (const booking of nonCancelled) {
      const p = calculateBookingProfit(booking, services);
      totalVendorPayouts += p.baseCost;
      totalNetProfit += p.netProfit;
    }

    for (const booking of completedList) {
      const p = calculateBookingProfit(booking, services);
      completedRevenue += p.revenue;
      completedBaseCost += p.baseCost;
      completedNetProfit += p.netProfit;
      if (booking.date === today) {
        todayNetProfit += p.netProfit;
      }
      if (booking.date.startsWith(monthPrefix)) {
        monthNetProfit += p.netProfit;
      }
    }

    const overallMarginPercent =
      totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;

    return {
      total,
      pending,
      assigned,
      activeJobs,
      urgentActive,
      completed,
      totalRevenue,
      totalVendorPayouts,
      totalNetProfit,
      overallMarginPercent,
      completedRevenue,
      completedBaseCost,
      completedNetProfit,
      todayNetProfit,
      monthNetProfit,
    };
  }, [bookings, services]);

  // Category Revenue & Profit Breakdown for Overview Tab
  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { id: string; label: string; orders: number; revenue: number; payouts: number; profit: number }
    >();
    const catLabelMap = new Map<string, string>();
    for (const c of categories) {
      catLabelMap.set(c.id, `${c.icon} ${c.nameEn}`);
    }

    for (const booking of bookings) {
      if (booking.status === 'Cancelled') continue;
      for (const item of booking.items) {
        const catId = item.category || 'other';
        const existing = map.get(catId) || {
          id: catId,
          label: catLabelMap.get(catId) || catId,
          orders: 0,
          revenue: 0,
          payouts: 0,
          profit: 0,
        };
        const catalogSrv = services.find((s) => s.id === item.serviceId);
        const unitCost =
          typeof item.baseCost === 'number' ? item.baseCost : catalogSrv?.baseCost ?? 0;
        const lineRev = item.price * item.quantity;
        const lineCost = unitCost * item.quantity;
        existing.orders += item.quantity;
        existing.revenue += lineRev;
        existing.payouts += lineCost;
        existing.profit += lineRev - lineCost;
        map.set(catId, existing);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [bookings, categories, services]);

  const pendingApprovalsCount = useMemo(() => {
    const pStaff = staff.filter(
      (s) => (s.approvalStatus || 'Approved') === 'Pending Approval'
    ).length;
    const pShops = shops.filter((s) => s.approvalStatus === 'Pending Approval').length;
    const pServices = services.filter(
      (s) => s.partnerShopId && s.approvalStatus === 'Pending Review'
    ).length;
    return pStaff + pShops + pServices;
  }, [staff, shops, services]);

  const unsettledJobsCount = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'Completed' &&
          Boolean(b.assignedStaffId || b.partnerShopId) &&
          !b.settledAt
      ).length,
    [bookings]
  );

  const urgentCount = useMemo(
    () => bookings.filter((b) => Boolean(b.isExpressUrgent)).length,
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingFilter === 'Urgent') {
        if (!b.isExpressUrgent) return false;
      } else if (bookingFilter !== 'All' && b.status !== bookingFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.mobile.includes(q) ||
        b.address.toLowerCase().includes(q)
      );
    });
  }, [bookings, bookingFilter, searchQuery]);

  const activePin = normalizeSixDigitPin(appSettings.adminPin, ADMIN_PIN);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanInput = pinInput.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanInput)) {
      setPinError('Enter a valid 6-digit numeric Admin PIN · 6 अंकों का पिन दर्ज करें।');
      return;
    }
    if (cleanInput === activePin) {
      setIsAuthenticated(true);
      setPinError('');
      try {
        window.sessionStorage.setItem('quickcare_admin_auth', '1');
      } catch {
        // Ignore sessionStorage error
      }
    } else {
      setPinError('Incorrect 6-digit Admin PIN · गलत एडमिन पिन। कृपया सही पिन दर्ज करें।');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPinInput('');
    try {
      window.sessionStorage.removeItem('quickcare_admin_auth');
    } catch {
      // Ignore
    }
  };

  const openReportModal = (booking: BookingRecord) => {
    setReportModalBooking(booking);
    setReportUrlInput(
      booking.reportUrl && !booking.reportUrl.startsWith('data:') ? booking.reportUrl : ''
    );
    setReportNameInput(booking.reportName || `${booking.id}_Lab_Report.pdf`);
  };

  const handleReportFileSelect = (file: File) => {
    if (!reportModalBooking) return;
    if (file.size > 1.8 * 1024 * 1024) {
      pushToast(
        'File too large for LocalStorage',
        'Please upload a PDF/Image under 1.8 MB or paste a direct cloud report link.',
        'amber'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      attachBookingReport(reportModalBooking.id, dataUrl, file.name);
      setReportModalBooking(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveReportLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportModalBooking || !reportUrlInput.trim()) return;
    attachBookingReport(
      reportModalBooking.id,
      reportUrlInput.trim(),
      reportNameInput.trim() || `${reportModalBooking.id}_Report.pdf`
    );
    setReportModalBooking(null);
  };

  // PIN Login Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 flex items-center gap-2.5">
              <BrandLogoMark sizeClassName="h-8 w-8" />
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f766e] truncate">
                QuickCare
              </span>
            </div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Portal</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <BrandLogoMark sizeClassName="h-10 w-10" />
              <div>
                <h1 className="text-lg font-bold text-slate-900">Super Admin Login</h1>
                <p className="text-xs text-slate-500">सुपर एडमिन कंट्रोल पैनल लॉगिन</p>
              </div>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Enter 6-Digit Admin PIN · 6 अंकों का एडमिन पिन दर्ज करें
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setPinError('');
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-mono text-xl tracking-[0.4em] text-center text-slate-900 tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
                {activePin === ADMIN_PIN && (
                  <p className="text-xs text-slate-500 mt-2 text-center">
                    Default PIN: <span className="font-mono font-bold text-slate-800">123456</span>
                  </p>
                )}
              </div>

              {pinError && (
                <p role="alert" className="text-xs font-semibold text-red-700 text-center">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Unlock Super Admin Panel
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
      {/* Super Admin Top Bar */}
      <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f766e] truncate">
              QuickCare
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-slate-500 truncate">
              Super Admin Control Panel · Sultanganj
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {appSettings.showApkDownloadButton !== false && (
              <button
                type="button"
                onClick={() => setApkGuideOpen(true)}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs sm:text-sm font-semibold text-teal-800 whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-700" />
                <span>APK</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-700" />
              <span className="sm:hidden">Portal</span>
              <span className="hidden sm:inline">Booking Portal</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Lock admin dashboard"
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto overflow-x-hidden px-3 sm:px-6 py-5 space-y-5">
        {/* 6 CLEAN, SCROLLABLE HORIZONTAL TABS */}
        <nav
          aria-label="Super Admin control sections"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200"
        >
          {(
            [
              {
                id: 'overview' as AdminTab,
                label: 'Overview & Finance',
                Icon: BarChart3,
              },
              {
                id: 'bookings' as AdminTab,
                label: `Bookings & Operations (${bookings.length})`,
                Icon: ClipboardList,
              },
              {
                id: 'catalog' as AdminTab,
                label: 'Categories & Services',
                Icon: Layers,
              },
              {
                id: 'partners' as AdminTab,
                label: `Staff & Shop Approvals${
                  pendingApprovalsCount > 0 ? ` (${pendingApprovalsCount})` : ''
                }`,
                Icon: ShieldCheck,
              },
              {
                id: 'referrals' as AdminTab,
                label: `Partner / Doctor Codes (${partnerReferralCodes.length})`,
                Icon: Gift,
              },
              {
                id: 'customers' as AdminTab,
                label: `Customers & Wallet (${customers.length})`,
                Icon: BookUser,
              },
              {
                id: 'settings' as AdminTab,
                label: 'App Settings & Offers',
                Icon: Settings,
              },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 sm:px-4 rounded-t-xl text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-teal-700 text-teal-800 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* ============================================================ */}
        {/* TAB 1: OVERVIEW & FINANCE (DASHBOARD)                        */}
        {/* ============================================================ */}
        {activeTab === 'overview' && (
          <section className="space-y-5">
            {/* Export Bar + Profit Snapshot */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                  Overview &amp; Finance Dashboard · वित्तीय व संचालन सारांश
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live booking volume, gross revenue, vendor/staff payouts, and net profit margins.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select month for CSV export"
                  value={exportMonth}
                  onChange={(e) => setExportMonth(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-700"
                >
                  <option value="ALL">All Bookings ({bookings.length})</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      Month: {ym}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Export CSV/Excel Report</span>
                </button>
              </div>
            </div>

            {/* 6 Live Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Total Bookings · कुल बुकिंग</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
                  {metrics.total}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {customers.length} customers · {services.filter((s) => s.active).length} active services
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">
                  Pending / Active Jobs · सक्रिय कार्य
                </p>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-amber-600 tabular-nums mt-1.5">
                  {metrics.activeJobs}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {metrics.pending} Pending · {metrics.assigned} Assigned
                  {metrics.urgentActive > 0 ? ` · ${metrics.urgentActive} Urgent` : ''}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Completed Jobs · पूर्ण कार्य</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
                  {metrics.completed}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {unsettledJobsCount} awaiting vendor settlement
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Total Revenue (₹) · कुल आय</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-teal-800 tabular-nums mt-1.5">
                  {formatINR(metrics.totalRevenue)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Completed: {formatINR(metrics.completedRevenue)}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">
                  Total Vendor Payouts (₹) · कुल वेंडर लागत
                </p>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-800 tabular-nums mt-1.5">
                  {formatINR(metrics.totalVendorPayouts)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Completed payouts: {formatINR(metrics.completedBaseCost)}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-teal-200 p-4 sm:p-5">
                <p className="text-xs font-semibold text-teal-800">Net Profit (₹) · शुद्ध लाभ</p>
                <p
                  className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1.5 ${
                    metrics.totalNetProfit < 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {metrics.totalNetProfit < 0
                    ? `-${formatINR(Math.abs(metrics.totalNetProfit))}`
                    : formatINR(metrics.totalNetProfit)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {formatMarginPercent(metrics.overallMarginPercent)} margin · Today:{' '}
                  <strong className="text-emerald-700">{formatINR(metrics.todayNetProfit)}</strong> · Month:{' '}
                  <strong className="text-teal-800">{formatINR(metrics.monthNetProfit)}</strong>
                </p>
              </div>
            </div>

            {/* Quick Action Alerts Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  setBookingFilter('Urgent');
                  setActiveTab('bookings');
                }}
                className="rounded-2xl bg-white border border-slate-200 hover:border-red-300 p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">Urgent / Express 60-Min</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                    {metrics.urgentActive} Active Urgent {metrics.urgentActive === 1 ? 'Job' : 'Jobs'}
                  </p>
                </div>
                <Zap className="w-5 h-5 text-red-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('partners')}
                className="rounded-2xl bg-white border border-slate-200 hover:border-amber-300 p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">Pending Staff / Shop Approvals</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                    {pendingApprovalsCount} Waiting Review
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('partners')}
                className="rounded-2xl bg-white border border-slate-200 hover:border-teal-300 p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">Unsettled Vendor Payouts</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                    {unsettledJobsCount} Completed Jobs to Settle
                  </p>
                </div>
                <Store className="w-5 h-5 text-teal-700 shrink-0" />
              </button>
            </div>

            {/* Category Revenue & Profit Breakdown Table */}
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">
                  Category-Wise Financial Breakdown · श्रेणी अनुसार आय व लाभ
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Service Category</th>
                      <th className="py-3 px-4 text-right">Booked Units</th>
                      <th className="py-3 px-4 text-right">Revenue (₹)</th>
                      <th className="py-3 px-4 text-right">Vendor Payouts (₹)</th>
                      <th className="py-3 px-4 text-right">Net Profit (₹)</th>
                      <th className="py-3 px-4 text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {categoryBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          No booking financial records yet.
                        </td>
                      </tr>
                    ) : (
                      categoryBreakdown.map((row) => {
                        const margin = row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {row.label}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {row.orders}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatINR(row.revenue)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                              {formatINR(row.payouts)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                              {formatINR(row.profit)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-teal-800">
                              {formatMarginPercent(margin)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 2: BOOKINGS & OPERATIONS                                 */}
        {/* ============================================================ */}
        {activeTab === 'bookings' && (
          <section className="space-y-4">
            {/* WhatsApp Auto-Sync Top Action Bar */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900">
                  Bookings &amp; Live Dispatch · व्हाट्सऐप ऑटो-सिंक
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Paste any customer WhatsApp booking message to import the order, customer profile, and revenue instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenWaImport}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Inbox className="w-4 h-4" />
                <span>📥 Import Booking from WhatsApp</span>
              </button>
            </div>

            {/* Search & Status Filters (Including Urgent / Express) */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, customer, mobile, or address..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'All' as BookingFilter, label: 'All' },
                    { id: 'Pending' as BookingFilter, label: 'Pending' },
                    { id: 'Assigned' as BookingFilter, label: 'Assigned' },
                    { id: 'Completed' as BookingFilter, label: 'Completed' },
                    { id: 'Urgent' as BookingFilter, label: `Urgent / Express (${urgentCount})` },
                    { id: 'Cancelled' as BookingFilter, label: 'Cancelled' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBookingFilter(item.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      bookingFilter === item.id
                        ? item.id === 'Urgent'
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'bg-white text-teal-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
                <p className="text-sm font-semibold text-slate-800">No bookings match your filter</p>
                <p className="text-xs text-slate-500 mt-1">
                  Try clearing the search query or switching the filter tab.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop High-Density Bookings Table */}
                <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Booking / Slot</th>
                          <th className="py-3 px-4">Customer &amp; Address</th>
                          <th className="py-3 px-4">Services &amp; Photos</th>
                          <th className="py-3 px-4 text-right">Amount / Profit</th>
                          <th className="py-3 px-4">Assign Staff &amp; Shop Partner</th>
                          <th className="py-3 px-4">Status &amp; Report</th>
                          <th className="py-3 px-4 text-right">WhatsApp Updates</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm align-top">
                        {filteredBookings.map((booking) => {
                          const profit = calculateBookingProfit(booking, services);
                          const assignedStaff = staff.find((s) => s.id === booking.assignedStaffId);
                          const assignedShop = shops.find((s) => s.id === booking.partnerShopId);
                          const isCompleted = booking.status === 'Completed';
                          const isCancelled = booking.status === 'Cancelled';
                          const isUrgent = Boolean(booking.isExpressUrgent);

                          return (
                            <tr
                              key={booking.id}
                              className={`transition-colors ${
                                isUrgent
                                  ? 'bg-red-50/60 hover:bg-red-50 border-l-4 border-l-red-600'
                                  : 'hover:bg-slate-50/70'
                              }`}
                            >
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <p className="font-mono font-bold text-teal-800">{booking.id}</p>
                                  {isUrgent && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold uppercase">
                                      <Zap className="w-2.5 h-2.5" />
                                      <span>URGENT</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-700 mt-0.5">
                                  {formatDisplayDate(booking.date)}
                                </p>
                                <p className="text-xs text-slate-500">{booking.timeSlot}</p>
                                <p className="font-mono text-[11px] text-slate-500 mt-1">
                                  OTP: <strong className="text-slate-800">{booking.serviceOtp}</strong>
                                </p>
                              </td>

                              <td className="py-3.5 px-4 max-w-[220px]">
                                <p className="font-semibold text-slate-900">{booking.customerName}</p>
                                {booking.patientName && (
                                  <p className="text-[11px] font-semibold text-teal-800">
                                    For: {booking.patientName} ({booking.patientRelation || 'Family'})
                                  </p>
                                )}
                                <a
                                  href={`tel:+91${booking.mobile}`}
                                  className="inline-flex items-center gap-1 font-mono text-xs text-teal-800 hover:underline mt-0.5 tabular-nums"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>{booking.mobile}</span>
                                </a>
                                <p className="text-xs text-slate-500 mt-1 leading-snug">
                                  {booking.address}
                                </p>
                              </td>

                              <td className="py-3.5 px-4 max-w-[220px]">
                                <ul className="space-y-0.5 text-xs text-slate-800">
                                  {booking.items.map((item) => (
                                    <li key={item.serviceId}>
                                      {item.nameEn}
                                      {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                                    </li>
                                  ))}
                                </ul>
                                <p className="text-[11px] text-slate-500 mt-1">
                                  {booking.paymentMode}
                                  {booking.upiTransactionId
                                    ? ` · UTR ${booking.upiTransactionId}`
                                    : ''}
                                </p>
                                {booking.referralCode && (
                                  <p className="text-[11px] font-semibold text-teal-800 mt-0.5">
                                    Ref: <span className="font-mono">{booking.referralCode}</span>
                                    {booking.referralType === 'partner' &&
                                    booking.partnerCommissionPercent
                                      ? ` (${booking.partnerCommissionPercent}% comm.)`
                                      : booking.referralRewardCredited
                                      ? ' (Bonus Credited)'
                                      : ''}
                                  </p>
                                )}
                                {booking.customerRating && (
                                  <p className="text-[11px] font-semibold text-amber-700 mt-1 flex items-center gap-1">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                                    <span>{booking.customerRating}/5</span>
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                  {booking.prescriptionImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLightboxImage({
                                          src: booking.prescriptionImage!,
                                          title: `${booking.id} — Prescription`,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
                                    >
                                      <FileImage className="w-3.5 h-3.5" />
                                      <span>Rx</span>
                                    </button>
                                  )}
                                  {booking.beforeWorkImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLightboxImage({
                                          src: booking.beforeWorkImage!,
                                          title: `${booking.id} — Before Work Photo`,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:underline cursor-pointer"
                                    >
                                      <Camera className="w-3.5 h-3.5" />
                                      <span>Before</span>
                                    </button>
                                  )}
                                  {(booking.afterWorkImage || booking.workProofImage) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLightboxImage({
                                          src: (booking.afterWorkImage || booking.workProofImage)!,
                                          title: booking.beforeWorkImage
                                            ? `${booking.id} — After Work Photo`
                                            : `${booking.id} — Sample / Work Proof`,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                                    >
                                      <Camera className="w-3.5 h-3.5" />
                                      <span>{booking.beforeWorkImage ? 'After' : 'Proof'}</span>
                                    </button>
                                  )}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <p className="font-mono font-bold text-slate-900 tabular-nums">
                                  {formatINR(booking.totalAmount)}
                                </p>
                                {!isCancelled ? (
                                  <p
                                    className={`font-mono text-xs font-bold tabular-nums mt-0.5 ${
                                      isCompleted ? 'text-emerald-700' : 'text-teal-800'
                                    }`}
                                  >
                                    +{formatINR(profit.netProfit)} (
                                    {formatMarginPercent(profit.marginPercent)})
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-slate-400">Cancelled</p>
                                )}
                              </td>

                              <td className="py-3.5 px-4 min-w-[205px] space-y-2">
                                <select
                                  aria-label={`Assign staff for ${booking.id}`}
                                  value={booking.assignedStaffId || ''}
                                  onChange={(e) => assignBookingStaff(booking.id, e.target.value)}
                                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-700"
                                >
                                  <option value="">Staff: Unassigned</option>
                                  {staff.map((member) => (
                                    <option key={member.id} value={member.id}>
                                      Staff: {member.name} ({member.role})
                                    </option>
                                  ))}
                                </select>

                                <select
                                  aria-label={`Assign shop partner for ${booking.id}`}
                                  value={booking.partnerShopId || ''}
                                  onChange={(e) => assignBookingShop(booking.id, e.target.value)}
                                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-700"
                                >
                                  <option value="">Shop Partner: None</option>
                                  {shops.map((shop) => (
                                    <option key={shop.id} value={shop.id}>
                                      Shop: {shop.shopName}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              <td className="py-3.5 px-4 min-w-[156px] space-y-2">
                                <select
                                  aria-label={`Status for ${booking.id}`}
                                  value={booking.status}
                                  onChange={(e) =>
                                    updateBookingStatus(
                                      booking.id,
                                      e.target.value as BookingStatus
                                    )
                                  }
                                  className={`w-full min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold focus:outline-none ${
                                    booking.status === 'Completed'
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                      : booking.status === 'Cancelled'
                                      ? 'border-red-300 bg-red-50 text-red-800'
                                      : booking.status === 'Assigned'
                                      ? 'border-teal-300 bg-teal-50 text-teal-900'
                                      : 'border-amber-300 bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {ALL_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>

                                {!isCancelled && (
                                  <button
                                    type="button"
                                    onClick={() => openReportModal(booking)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap cursor-pointer"
                                  >
                                    <FileUp className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {booking.reportUrl
                                        ? 'Update Report / Invoice'
                                        : 'Upload Report / Invoice'}
                                    </span>
                                  </button>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="flex flex-col items-end gap-1.5">
                                  {assignedStaff ? (
                                    <a
                                      href={buildStaffDispatchWhatsAppUrl(booking, assignedStaff)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                                    >
                                      <span>📲 Forward to Staff</span>
                                    </a>
                                  ) : (
                                    <span
                                      title="Select a field staff member in the Assignment column first"
                                      className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-medium border border-slate-200"
                                    >
                                      <span>📲 Assign Staff to Forward</span>
                                    </span>
                                  )}

                                  <a
                                    href={buildCustomerAutoWhatsAppUrl(booking, assignedStaff)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold"
                                  >
                                    <span>✅ Send Status / Report</span>
                                  </a>

                                  {assignedShop && (
                                    <a
                                      href={buildShopDispatchWhatsAppUrl(booking, assignedShop)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
                                    >
                                      <Store className="w-3 h-3" />
                                      <span>Forward to Shop</span>
                                    </a>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => sendBookingReminder(booking.id)}
                                    disabled={isCompleted || isCancelled}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-teal-800 disabled:opacity-40 cursor-pointer"
                                  >
                                    <BellRing className="w-3 h-3" />
                                    <span>SMS Alert</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile & Tablet Structured Booking Cards */}
                <div className="lg:hidden space-y-3">
                  {filteredBookings.map((booking) => {
                    const profit = calculateBookingProfit(booking, services);
                    const assignedStaff = staff.find((s) => s.id === booking.assignedStaffId);
                    const assignedShop = shops.find((s) => s.id === booking.partnerShopId);
                    const isCompleted = booking.status === 'Completed';
                    const isCancelled = booking.status === 'Cancelled';
                    const isUrgent = Boolean(booking.isExpressUrgent);

                    return (
                      <article
                        key={booking.id}
                        className={`rounded-2xl p-4 space-y-3 ${
                          isUrgent
                            ? 'bg-red-50/45 border-2 border-red-400'
                            : 'bg-white border border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono font-bold text-sm text-teal-800">
                                {booking.id}
                              </span>
                              {isUrgent && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold uppercase">
                                  <Zap className="w-2.5 h-2.5" />
                                  <span>URGENT</span>
                                </span>
                              )}
                              <span>{formatDisplayDate(booking.date)}</span>
                              <span className="font-mono">OTP {booking.serviceOtp}</span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900 mt-0.5">
                              {booking.customerName}
                            </h3>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-slate-900 tabular-nums">
                              {formatINR(booking.totalAmount)}
                            </p>
                            {!isCancelled && (
                              <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                                +{formatINR(profit.netProfit)}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 space-y-1">
                          <p>
                            <a
                              href={`tel:+91${booking.mobile}`}
                              className="font-mono font-semibold text-teal-800"
                            >
                              +91 {booking.mobile}
                            </a>{' '}
                            · {booking.timeSlot}
                          </p>
                          <p>{booking.address}</p>
                          <p className="font-medium text-slate-800">
                            {booking.items
                              .map((i) => (i.quantity > 1 ? `${i.nameEn} ×${i.quantity}` : i.nameEn))
                              .join(', ')}
                          </p>
                          {booking.referralCode && (
                            <p className="text-[11px] font-semibold text-teal-800">
                              Ref: <span className="font-mono">{booking.referralCode}</span>
                              {booking.referralType === 'partner' &&
                              booking.partnerCommissionPercent
                                ? ` · ${booking.partnerReferralName || 'Partner'} (${booking.partnerCommissionPercent}%)`
                                : booking.referrerCustomerName
                                ? ` · Referred by ${booking.referrerCustomerName}`
                                : ''}
                            </p>
                          )}
                        </div>

                        {(booking.prescriptionImage ||
                          booking.beforeWorkImage ||
                          booking.afterWorkImage ||
                          booking.workProofImage) && (
                          <div className="flex flex-wrap gap-2">
                            {booking.prescriptionImage && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: booking.prescriptionImage!,
                                    title: `${booking.id} Prescription`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3 py-1.5 cursor-pointer"
                              >
                                <FileImage className="w-3.5 h-3.5" />
                                <span>Rx</span>
                              </button>
                            )}
                            {booking.beforeWorkImage && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: booking.beforeWorkImage!,
                                    title: `${booking.id} Before Work Photo`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl px-3 py-1.5 cursor-pointer"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Before</span>
                              </button>
                            )}
                            {(booking.afterWorkImage || booking.workProofImage) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: (booking.afterWorkImage || booking.workProofImage)!,
                                    title: `${booking.id} After / Work Proof Photo`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 cursor-pointer"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>{booking.beforeWorkImage ? 'After' : 'Work Proof'}</span>
                              </button>
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                          <select
                            value={booking.assignedStaffId || ''}
                            onChange={(e) => assignBookingStaff(booking.id, e.target.value)}
                            className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900"
                          >
                            <option value="">Staff: Unassigned</option>
                            {staff.map((member) => (
                              <option key={member.id} value={member.id}>
                                Staff: {member.name}
                              </option>
                            ))}
                          </select>

                          <select
                            value={booking.partnerShopId || ''}
                            onChange={(e) => assignBookingShop(booking.id, e.target.value)}
                            className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900"
                          >
                            <option value="">Shop: None</option>
                            {shops.map((shop) => (
                              <option key={shop.id} value={shop.id}>
                                Shop: {shop.shopName}
                              </option>
                            ))}
                          </select>

                          <select
                            value={booking.status}
                            onChange={(e) =>
                              updateBookingStatus(booking.id, e.target.value as BookingStatus)
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Status: {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {assignedStaff ? (
                            <a
                              href={buildStaffDispatchWhatsAppUrl(booking, assignedStaff)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                            >
                              <span>📲 Forward to Staff</span>
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs font-medium">
                              <span>📲 Assign Staff to Forward</span>
                            </span>
                          )}
                          <a
                            href={buildCustomerAutoWhatsAppUrl(booking, assignedStaff)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold"
                          >
                            <span>✅ Send Status / Report to Customer</span>
                          </a>
                          {assignedShop && (
                            <a
                              href={buildShopDispatchWhatsAppUrl(booking, assignedShop)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-teal-300 bg-teal-50 text-teal-900 text-xs font-semibold"
                            >
                              <Store className="w-3.5 h-3.5" />
                              <span>WA Shop</span>
                            </a>
                          )}
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => openReportModal(booking)}
                              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold cursor-pointer"
                            >
                              <FileUp className="w-3.5 h-3.5 text-teal-700" />
                              <span>{booking.reportUrl ? 'Update Report' : 'Upload Report'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 3: CATEGORIES & SERVICES (PRICING & MARGIN)              */}
        {/* ============================================================ */}
        {activeTab === 'catalog' && <AdminServicesPanel />}

        {/* ============================================================ */}
        {/* TAB 4: STAFF & SHOP APPROVALS + SETTLEMENTS                  */}
        {/* ============================================================ */}
        {activeTab === 'partners' && <AdminPartnersControlPanel />}

        {/* ============================================================ */}
        {/* TAB 5: PARTNER / DOCTOR REFERRAL COMMISSION TRACKER          */}
        {/* ============================================================ */}
        {activeTab === 'referrals' && <AdminPartnerReferralsPanel />}

        {/* ============================================================ */}
        {/* TAB 6: CUSTOMERS & WALLET                                    */}
        {/* ============================================================ */}
        {activeTab === 'customers' && (
          <AdminCustomersPanel onBookingCreated={() => setActiveTab('bookings')} />
        )}

        {/* ============================================================ */}
        {/* TAB 6: APP SETTINGS & OFFERS (GLOBAL CONTROLS)               */}
        {/* ============================================================ */}
        {activeTab === 'settings' && <AdminSettingsPanel />}
      </main>

      {/* Upload PDF / Report Link Modal */}
      {reportModalBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setReportModalBooking(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Upload PDF Lab Report / Invoice Link
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {reportModalBooking.id} · {reportModalBooking.customerName} (+91{' '}
                  {reportModalBooking.mobile})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalBooking(null)}
                aria-label="Close report upload modal"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {reportModalBooking.reportUrl && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-800 truncate">
                    Current: {reportModalBooking.reportName || 'Report attached'}
                  </span>
                  <a
                    href={reportModalBooking.reportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline shrink-0"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  Option 1: Upload PDF or Report Image
                </p>
                <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-300 bg-teal-50/50 hover:bg-teal-50 px-4 py-5 text-center cursor-pointer transition-colors">
                  <FileUp className="w-5 h-5 text-teal-700" />
                  <span className="text-sm font-semibold text-teal-900">
                    Choose PDF / Image File
                  </span>
                  <span className="text-[11px] text-slate-500">
                    PDF, JPG, PNG up to 1.8 MB · Sends instant customer alert
                  </span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf,image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleReportFileSelect(file);
                    }}
                  />
                </label>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="flex-1 h-px bg-slate-200" />
                <span>OR · अथवा</span>
                <span className="flex-1 h-px bg-slate-200" />
              </div>

              <form onSubmit={handleSaveReportLink} className="space-y-3">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>Option 2: Paste Lab Report / Invoice URL</span>
                </p>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={reportNameInput}
                    onChange={(e) => setReportNameInput(e.target.value)}
                    placeholder="e.g. CBC_Lab_Report.pdf"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Report / Invoice URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={reportUrlInput}
                    onChange={(e) => setReportUrlInput(e.target.value)}
                    placeholder="https://example.com/reports/QC-1001.pdf"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Save Report Link &amp; Notify Customer
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox (Prescription & Staff Before/After Proof) */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-2xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <p className="text-sm font-bold text-slate-900 truncate">{lightboxImage.title}</p>
              <button
                type="button"
                data-android-modal-close="true"
                onClick={() => setLightboxImage(null)}
                aria-label="Close image preview"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[78vh] overflow-auto">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                className="max-w-full max-h-[70vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Import Booking from WhatsApp Modal */}
      {waImportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-import-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setWaImportOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 id="wa-import-modal-title" className="text-base font-bold text-slate-900">
                  📥 Import Booking from WhatsApp
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Copy the customer&apos;s booking message from WhatsApp and paste it below.
                </p>
              </div>
              <button
                type="button"
                data-android-modal-close="true"
                onClick={() => setWaImportOpen(false)}
                aria-label="Close WhatsApp import modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmWaImport} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label
                  htmlFor="wa-import-textarea"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Paste the WhatsApp booking message here
                </label>
                <textarea
                  id="wa-import-textarea"
                  rows={7}
                  value={waImportText}
                  onChange={(e) => {
                    setWaImportText(e.target.value);
                    if (waImportError) setWaImportError('');
                  }}
                  placeholder="Paste the full WhatsApp message received from customer (supports QC_SYNC code or readable order text)..."
                  className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50/60 text-xs font-mono text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600 resize-y"
                  autoFocus
                />
              </div>

              {/* Live Detection Preview */}
              {waImportPreview && waImportPreview.ok && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                    waImportPreview.isDuplicate
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-emerald-50/80 border-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          waImportPreview.isDuplicate ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      />
                      <span>
                        {waImportPreview.isDuplicate
                          ? `Duplicate Found: ${waImportPreview.data.id}`
                          : `Detected Order ${waImportPreview.data.id}`}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      {waImportPreview.source === 'sync_code' ? 'QC_SYNC Code' : 'Smart Text Parse'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                    <p className="truncate">
                      <span className="text-slate-500">Customer:</span>{' '}
                      <strong className="text-slate-900">{waImportPreview.data.customerName}</strong>
                    </p>
                    <p className="font-mono tabular-nums">
                      <span className="text-slate-500 font-sans">Mobile:</span> +91{' '}
                      {waImportPreview.data.mobile}
                    </p>
                    <p>
                      <span className="text-slate-500">Slot:</span>{' '}
                      {formatDisplayDate(waImportPreview.data.date)} · {waImportPreview.data.timeSlot}
                    </p>
                    <p className="font-mono font-bold text-emerald-800 tabular-nums">
                      <span className="text-slate-500 font-sans font-normal">Total:</span>{' '}
                      {formatINR(waImportPreview.data.totalAmount)} ({waImportPreview.data.paymentMode})
                    </p>
                  </div>

                  <p className="text-slate-600 truncate">
                    <span className="text-slate-500">Services ({waImportPreview.data.items.length}):</span>{' '}
                    {waImportPreview.data.items
                      .map((i) => (i.quantity > 1 ? `${i.nameEn} ×${i.quantity}` : i.nameEn))
                      .join(', ')}
                  </p>

                  {waImportPreview.isDuplicate && (
                    <p className="text-amber-800 font-semibold">
                      This Booking ID is already saved in your Admin Panel and will not be duplicated.
                    </p>
                  )}
                </div>
              )}

              {waImportError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {waImportError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWaImportOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    !waImportText.trim() ||
                    Boolean(waImportPreview && waImportPreview.ok && waImportPreview.isDuplicate)
                  }
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  Import &amp; Save Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminApkGuideModal
        isOpen={apkGuideOpen && appSettings.showApkDownloadButton !== false}
        onClose={() => setApkGuideOpen(false)}
      />
    </div>
  );
};
