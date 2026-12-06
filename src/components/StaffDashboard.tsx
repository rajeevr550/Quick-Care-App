import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  FlaskConical,
  IndianRupee,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  PlusCircle,
  Power,
  Smartphone,
  Star,
  Trash2,
  Truck,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { getTodayISO } from '../data/seedData';
import { compressImageFile } from '../lib/imageUtils';
import { calculateBookingProfit } from '../lib/profit';
import { formatDisplayDate, formatINR } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import { BookingRecord, TIME_SLOTS, isLabOrNursingStaff } from '../types';
import { BrandLogoMark } from './BrandLogo';

interface StaffDashboardProps {
  onBackToPortal: () => void;
  onOpenAuth: () => void;
}

function getTimeSlotRank(slot: string): number {
  const idx = TIME_SLOTS.findIndex((s) => s.value === slot);
  return idx === -1 ? 99 : idx;
}

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  onBackToPortal,
  onOpenAuth,
}) => {
  const {
    activeStaff,
    bookings,
    services,
    logoutStaff,
    toggleStaffDuty,
    markStaffOnTheWay,
    verifyOtpAndStartJob,
    uploadJobProofPhoto,
    uploadJobBeforePhoto,
    uploadJobAfterPhoto,
    toggleSampleDroppedAtLab,
    completeStaffJobAfterProof,
    addBookingAddOn,
    removeBookingAddOn,
    pushToast,
  } = useQuickCareStore();

  const [jobTab, setJobTab] = useState<'active' | 'completed'>('active');

  // Step 2: Verify Customer OTP & Start modal state
  const [otpModalBookingId, setOtpModalBookingId] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  // On-site Add-On form state per booking
  const [openAddOnJobId, setOpenAddOnJobId] = useState<string | null>(null);
  const [addOnName, setAddOnName] = useState('');
  const [addOnPrice, setAddOnPrice] = useState('');

  // Inline checklist error per job
  const [jobErrors, setJobErrors] = useState<Record<string, string>>({});

  const todayIso = getTodayISO();

  const myJobs = useMemo(() => {
    if (!activeStaff) return [];
    return bookings.filter((b) => b.assignedStaffId === activeStaff.id);
  }, [bookings, activeStaff]);

  const activeJobs = useMemo(
    () =>
      myJobs
        .filter((b) => b.status === 'Assigned' || b.status === 'Pending')
        .sort((a, b) => {
          const urgentDiff = Number(Boolean(b.isExpressUrgent)) - Number(Boolean(a.isExpressUrgent));
          if (urgentDiff !== 0) return urgentDiff;
          const dateDiff = a.date.localeCompare(b.date);
          if (dateDiff !== 0) return dateDiff;
          return getTimeSlotRank(a.timeSlot) - getTimeSlotRank(b.timeSlot);
        }),
    [myJobs]
  );

  const completedJobs = useMemo(
    () =>
      myJobs
        .filter((b) => b.status === 'Completed')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [myJobs]
  );

  const otpModalBooking = useMemo(
    () => (otpModalBookingId ? bookings.find((b) => b.id === otpModalBookingId) || null : null),
    [bookings, otpModalBookingId]
  );

  const metrics = useMemo(() => {
    let todayCompletedCount = 0;
    let cashToDeposit = 0;
    let todayCash = 0;
    let onlineUpiCollected = 0;
    let todayOnlineUpi = 0;
    let earnedCommission = 0;
    let pendingPayout = 0;

    for (const job of completedJobs) {
      const isToday = job.date === todayIso || job.updatedAt.slice(0, 10) === todayIso;
      if (isToday) todayCompletedCount += 1;

      const p = calculateBookingProfit(job, services);
      earnedCommission += p.baseCost;
      if (!job.settledAt) {
        pendingPayout += p.baseCost;
      }

      if (job.paymentMode === 'Cash / UPI on Visit') {
        cashToDeposit += job.totalAmount;
        if (isToday) todayCash += job.totalAmount;
      } else {
        onlineUpiCollected += job.totalAmount;
        if (isToday) todayOnlineUpi += job.totalAmount;
      }
    }

    return {
      activeCount: activeJobs.length,
      completedCount: completedJobs.length,
      todayCompletedCount,
      cashToDeposit,
      todayCash,
      onlineUpiCollected,
      todayOnlineUpi,
      earnedCommission,
      pendingPayout,
    };
  }, [activeJobs, completedJobs, services, todayIso]);

  if (!activeStaff) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 flex items-center gap-2.5">
              <BrandLogoMark sizeClassName="h-8 w-8" />
              <span className="font-display text-sm sm:text-lg font-extrabold tracking-tight text-[#0f766e] truncate">
                <span className="sm:hidden">QuickCare Staff</span>
                <span className="hidden sm:inline">QuickCare Staff Portal</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Portal</span>
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">Field Staff Sign-In Required</h1>
            <p className="text-xs text-slate-600">
              Please sign in with your approved Field Staff mobile number and 6-digit PIN.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              Open Staff Login · लॉगिन करें
            </button>
          </div>
        </main>
      </div>
    );
  }

  const visibleJobs = jobTab === 'active' ? activeJobs : completedJobs;
  const isOnline = Boolean(activeStaff.isOnline);
  const staffSkillsList =
    activeStaff.specialties && activeStaff.specialties.length > 0
      ? activeStaff.specialties
      : activeStaff.specialty
      ? [activeStaff.specialty]
      : [activeStaff.role];

  const staffIsLab = isLabOrNursingStaff(activeStaff);
  const staffHasHomeSkill = staffSkillsList.some(
    (s) =>
      !s.toLowerCase().includes('phlebotomist') &&
      !s.toLowerCase().includes('nursing') &&
      !s.toLowerCase().includes('blood')
  );

  const isJobLabChecklist = (job: BookingRecord): boolean => {
    if (staffIsLab && staffHasHomeSkill) {
      return job.items.some((i) => i.category === 'health');
    }
    return staffIsLab;
  };

  const clearJobError = (bookingId: string) => {
    setJobErrors((prev) => {
      if (!prev[bookingId]) return prev;
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });
  };

  const handlePhotoUpload = async (
    bookingId: string,
    kind: 'sample' | 'before' | 'after',
    file: File
  ) => {
    try {
      const dataUrl = await compressImageFile(file, 720, 0.65);
      if (kind === 'sample') {
        uploadJobProofPhoto(bookingId, dataUrl, file.name);
      } else if (kind === 'before') {
        uploadJobBeforePhoto(bookingId, dataUrl, file.name);
      } else {
        uploadJobAfterPhoto(bookingId, dataUrl, file.name);
      }
      clearJobError(bookingId);
    } catch {
      pushToast('Could not read photo', 'Please pick a JPG or PNG image', 'amber');
    }
  };

  const handleOtpStartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpModalBooking) return;
    const res = verifyOtpAndStartJob(otpModalBooking.id, otpInput);
    if (!res.ok) {
      setOtpError(res.error || 'Incorrect OTP.');
      return;
    }
    clearJobError(otpModalBooking.id);
    setOtpModalBookingId(null);
    setOtpInput('');
    setOtpError('');
  };

  const handleAddOnSubmit = (e: React.FormEvent, bookingId: string) => {
    e.preventDefault();
    const numericPrice = Number(addOnPrice);
    if (!addOnName.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0) return;
    addBookingAddOn(bookingId, addOnName.trim(), numericPrice);
    setAddOnName('');
    setAddOnPrice('');
    setOpenAddOnJobId(null);
  };

  const handleCompleteStep3 = (job: BookingRecord, isLabJob: boolean) => {
    const res = completeStaffJobAfterProof(job.id, isLabJob);
    if (!res.ok) {
      setJobErrors((prev) => ({
        ...prev,
        [job.id]: res.error || 'Complete all required steps before finishing.',
      }));
      return;
    }
    clearJobError(job.id);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm sm:text-base font-extrabold text-teal-800 truncate">
              {activeStaff.name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {staffSkillsList.join(' · ')}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Online / Offline Duty Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={isOnline}
              onClick={() => toggleStaffDuty(activeStaff.id)}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                isOnline
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-slate-100 text-slate-600'
              }`}
            >
              <Power className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{isOnline ? 'Online' : 'Offline'}</span>
              <span className="hidden sm:inline">
                {isOnline ? 'On Duty · ऑनलाइन' : 'Off Duty · ऑफलाइन'}
              </span>
            </button>

            <button
              type="button"
              onClick={onBackToPortal}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Portal</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logoutStaff();
                onBackToPortal();
              }}
              aria-label="Logout staff"
              className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto overflow-x-hidden px-3 sm:px-6 py-6 space-y-6">
        {/* Daily Cash-in-Hand & Payout Tracker */}
        <section
          aria-label="Daily cash-in-hand and payout tracker"
          className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                Daily Cash-in-Hand &amp; Payout Tracker · दैनिक नकद एवं कमाई
              </h1>
              <p className="text-xs text-slate-500">
                Duty:{' '}
                <strong className={isOnline ? 'text-emerald-700' : 'text-slate-600'}>
                  {isOnline ? 'Online' : 'Offline'}
                </strong>{' '}
                · {activeStaff.area}
                {activeStaff.pincode ? ` (${activeStaff.pincode})` : ''} · +91 {activeStaff.phone}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. Today's Jobs Completed */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>Today&apos;s Jobs Completed</span>
              </p>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {metrics.todayCompletedCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                Total Done: {metrics.completedCount} · Active: {metrics.activeCount}
              </p>
            </div>

            {/* 2. Cash Collected (To Deposit at Office) */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <p className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                <span>Cash Collected (Office Deposit)</span>
              </p>
              <p className="font-mono text-2xl font-bold text-amber-800 tabular-nums mt-1">
                {formatINR(metrics.cashToDeposit)}
              </p>
              <p className="text-[11px] text-amber-900/80 mt-0.5 tabular-nums">
                To Deposit at Office · Today: {formatINR(metrics.todayCash)}
              </p>
            </div>

            {/* 3. Online UPI Collected */}
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5">
              <p className="text-xs font-semibold text-sky-950 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>Online UPI Collected</span>
              </p>
              <p className="font-mono text-2xl font-bold text-sky-800 tabular-nums mt-1">
                {formatINR(metrics.onlineUpiCollected)}
              </p>
              <p className="text-[11px] text-sky-900/80 mt-0.5 tabular-nums">
                Prepaid UPI Orders · Today: {formatINR(metrics.todayOnlineUpi)}
              </p>
            </div>

            {/* 4. My Earned Commission/Salary */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
              <p className="text-xs font-semibold text-teal-900 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 shrink-0" />
                <span>My Earned Commission / Salary</span>
              </p>
              <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                {formatINR(metrics.earnedCommission)}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                Pending Payout: {formatINR(metrics.pendingPayout)}
              </p>
            </div>
          </div>
        </section>

        {/* My Assigned Jobs */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                My Assigned Jobs · मेरे सौंपे गए कार्य
              </h2>
              <p className="text-xs text-slate-500">
                Sorted by Urgent / Express priority first, then scheduled time slot
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-200/70 self-start">
              <button
                type="button"
                onClick={() => setJobTab('active')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  jobTab === 'active'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active Jobs ({activeJobs.length})
              </button>
              <button
                type="button"
                onClick={() => setJobTab('completed')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  jobTab === 'completed'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Completed ({completedJobs.length})
              </button>
            </div>
          </div>

          {visibleJobs.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                {jobTab === 'active'
                  ? 'No active jobs assigned right now'
                  : 'No completed jobs yet'}
              </p>
              <p className="text-xs text-slate-500">
                Keep your duty switch Online so the QuickCare Admin desk can dispatch visits to you.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleJobs.map((job) => {
                const isCompleted = job.status === 'Completed';
                const isOtpVerified = Boolean(job.otpVerifiedAt || job.jobStartedAt);
                const isOnTheWay =
                  Boolean(job.onTheWayAt) ||
                  job.staffJobStage === 'on_the_way' ||
                  isOtpVerified ||
                  isCompleted;
                const isCashToCollect = job.paymentMode === 'Cash / UPI on Visit';
                const isUrgent = Boolean(job.isExpressUrgent);
                const isLabJob = isJobLabChecklist(job);

                const labReadyToComplete =
                  isOtpVerified && Boolean(job.workProofImage) && Boolean(job.sampleDroppedAtLab);
                const techReadyToComplete =
                  isOtpVerified && Boolean(job.beforeWorkImage) && Boolean(job.afterWorkImage);
                const readyToComplete = isLabJob ? labReadyToComplete : techReadyToComplete;

                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${job.address}, Sultanganj ${job.pincode || '813213'}`
                )}`;
                const waCustomerUrl = `https://wa.me/91${job.mobile
                  .replace(/\D/g, '')
                  .slice(-10)}?text=${encodeURIComponent(
                  `Namaste ${job.customerName} ji, main ${activeStaff.name} (${staffSkillsList[0]}) QuickCare Services se aapke booking ${job.id} (${job.timeSlot}) ke liye aa raha hoon.`
                )}`;

                const isAddOnFormOpen = openAddOnJobId === job.id;
                const stepError = jobErrors[job.id];

                return (
                  <article
                    key={job.id}
                    className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                      isUrgent
                        ? 'bg-red-50/40 border-2 border-red-500'
                        : 'bg-white border border-slate-200'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold text-sm text-teal-800">
                              {job.id}
                            </span>
                            {isUrgent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wide">
                                <Zap className="w-3 h-3" />
                                <span>URGENT / EXPRESS</span>
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatDisplayDate(job.date)}</span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 mt-0.5">
                            {job.customerName}
                          </h3>
                          {job.patientName && (
                            <p className="text-xs font-semibold text-teal-800 mt-0.5">
                              Patient / For: {job.patientName} ({job.patientRelation || 'Family'}
                              {job.patientAge ? `, ${job.patientAge}y` : ''})
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`text-xs font-bold ${
                              isCompleted
                                ? 'text-emerald-700'
                                : isOtpVerified
                                ? 'text-teal-700'
                                : isOnTheWay
                                ? 'text-sky-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {isCompleted
                              ? 'Completed'
                              : isOtpVerified
                              ? 'OTP Verified · Started'
                              : isOnTheWay
                              ? 'On the Way'
                              : 'Assigned'}
                          </span>
                          <p className="text-[11px] font-semibold text-slate-600 flex items-center justify-end gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-teal-700" />
                            <span>{job.timeSlot}</span>
                          </p>
                        </div>
                      </div>

                      {/* Address + 1-Click Call / WhatsApp / Google Maps */}
                      <div className="space-y-2.5">
                        <p className="flex items-start gap-1.5 text-xs text-slate-700">
                          <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            {job.address}
                            {job.pincode ? ` (${job.pincode})` : ''}
                          </span>
                        </p>

                        <div className="grid grid-cols-3 gap-2">
                          <a
                            href={`tel:+91${job.mobile}`}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap"
                          >
                            <Phone className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                            <span>Call</span>
                          </a>
                          <a
                            href={waCustomerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-sky-900 whitespace-nowrap"
                          >
                            <Navigation className="w-3.5 h-3.5 shrink-0" />
                            <span>Google Maps</span>
                          </a>
                        </div>
                      </div>

                      {/* Services & On-Site Add-On Charges Box */}
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                        <div className="space-y-1">
                          {job.items.map((item) => (
                            <div
                              key={item.serviceId}
                              className="flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <span
                                  className={`font-semibold truncate ${
                                    item.isAddOn ? 'text-teal-800' : 'text-slate-900'
                                  }`}
                                >
                                  {item.quantity > 1
                                    ? `${item.nameEn} ×${item.quantity}`
                                    : item.nameEn}
                                </span>
                                {item.isAddOn && !isCompleted && (
                                  <button
                                    type="button"
                                    onClick={() => removeBookingAddOn(job.id, item.serviceId)}
                                    aria-label={`Remove ${item.nameEn}`}
                                    className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                                {item.price === 0 ? 'Quote' : formatINR(item.price * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {!isCompleted && (
                          <div className="pt-1.5 border-t border-dashed border-slate-200">
                            {!isAddOnFormOpen ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenAddOnJobId(job.id);
                                  setAddOnName('');
                                  setAddOnPrice('');
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 hover:text-teal-950 cursor-pointer"
                              >
                                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  + Add Extra Test / Spare Part · अतिरिक्त जाँच / पुर्जा जोड़ें
                                </span>
                              </button>
                            ) : (
                              <form
                                onSubmit={(e) => handleAddOnSubmit(e, job.id)}
                                className="space-y-2 bg-teal-50/60 border border-teal-200 rounded-xl p-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold text-teal-900">
                                    Add On-Site Extra Item (Updates Final Bill)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setOpenAddOnJobId(null)}
                                    className="text-slate-500 hover:text-slate-800 cursor-pointer"
                                    aria-label="Cancel add-on"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <input
                                    type="text"
                                    required
                                    value={addOnName}
                                    onChange={(e) => setAddOnName(e.target.value)}
                                    placeholder={
                                      isLabJob ? 'e.g. Extra Sugar Test' : 'e.g. Capacitor / Valve'
                                    }
                                    className="col-span-2 min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-teal-700"
                                  />
                                  <input
                                    type="number"
                                    min={1}
                                    required
                                    value={addOnPrice}
                                    onChange={(e) => setAddOnPrice(e.target.value)}
                                    placeholder="₹ Price"
                                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums focus:outline-none focus:border-teal-700"
                                  />
                                </div>
                                <button
                                  type="submit"
                                  className="w-full min-h-[34px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                                >
                                  Add to Customer Bill · बिल में जोड़ें
                                </button>
                              </form>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                          <span className="text-slate-600 font-medium">
                            {isCashToCollect
                              ? 'Final Bill to Collect (Cash/UPI)'
                              : 'Prepaid via Advance UPI'}
                          </span>
                          <span
                            className={`font-mono text-sm font-bold tabular-nums ${
                              isCashToCollect ? 'text-amber-800' : 'text-emerald-700'
                            }`}
                          >
                            {isCashToCollect
                              ? formatINR(job.totalAmount)
                              : `${formatINR(job.totalAmount)} Paid`}
                          </span>
                        </div>
                      </div>

                      {/* Step-by-Step Job Execution Workflow (Active Jobs) */}
                      {!isCompleted ? (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                              Job Execution Steps · कार्य चरण
                            </p>
                            <span className="text-[11px] font-semibold text-teal-800">
                              {isLabJob ? 'Lab Checklist' : 'Technician Checklist'}
                            </span>
                          </div>

                          {/* Step 1 & Step 2 Buttons */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                markStaffOnTheWay(job.id);
                                clearJobError(job.id);
                              }}
                              disabled={isOnTheWay}
                              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                isOnTheWay
                                  ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 cursor-default'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                              }`}
                            >
                              <Truck className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isOnTheWay ? '1. On the Way ✓' : '1. On the Way · रास्ते में'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOtpModalBookingId(job.id);
                                setOtpInput('');
                                setOtpError('');
                              }}
                              disabled={isOtpVerified}
                              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                isOtpVerified
                                  ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 cursor-default'
                                  : 'bg-teal-700 hover:bg-teal-800 text-white'
                              }`}
                            >
                              <KeyRound className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isOtpVerified
                                  ? '2. OTP Verified ✓'
                                  : '2. Verify Customer OTP & Start'}
                              </span>
                            </button>
                          </div>

                          {/* Step 3: Role-Specific Checklist & Proof Photo Upload */}
                          <div
                            className={`rounded-xl border p-3 space-y-2.5 ${
                              isOtpVerified
                                ? 'border-teal-200 bg-white'
                                : 'border-slate-200 bg-slate-100/70 opacity-85'
                            }`}
                          >
                            <p className="text-xs font-bold text-slate-900">
                              3. Upload Proof Photo &amp; Complete
                              {!isOtpVerified && (
                                <span className="font-normal text-slate-500">
                                  {' '}
                                  (Verify Step 2 OTP first)
                                </span>
                              )}
                            </p>

                            {isLabJob ? (
                              /* LAB PHLEBOTOMIST CHECKLIST */
                              <div className="space-y-2.5">
                                {/* Sample Vial Photo */}
                                <div
                                  className={`rounded-xl border p-2.5 ${
                                    job.workProofImage
                                      ? 'border-emerald-200 bg-emerald-50/70'
                                      : 'border-dashed border-slate-300 bg-slate-50/50'
                                  }`}
                                >
                                  {job.workProofImage ? (
                                    <div className="flex items-center justify-between gap-2.5">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <img
                                          src={job.workProofImage}
                                          alt="Sample vial proof"
                                          className="w-10 h-10 rounded-lg object-cover border border-emerald-200 shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                                            <Camera className="w-3.5 h-3.5 shrink-0" />
                                            <span>Sample Vial Photo Attached ✓</span>
                                          </p>
                                          <p className="text-[11px] text-emerald-700 truncate">
                                            {job.workProofName || 'Sample photo'}
                                          </p>
                                        </div>
                                      </div>
                                      <label className="text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer">
                                        <span>Change</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="sr-only"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) handlePhotoUpload(job.id, 'sample', file);
                                          }}
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <label className="flex items-center justify-between gap-2.5 cursor-pointer">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <Upload className="w-4 h-4 text-teal-700 shrink-0" />
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-slate-900">
                                            Sample Vial Photo *
                                          </p>
                                          <p className="text-[11px] text-slate-500">
                                            सैंपल वायल की फोटो अपलोड करें
                                          </p>
                                        </div>
                                      </div>
                                      <span className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800 whitespace-nowrap shrink-0">
                                        Upload Photo
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="sr-only"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handlePhotoUpload(job.id, 'sample', file);
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>

                                {/* Sample Dropped at Lab Toggle */}
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={Boolean(job.sampleDroppedAtLab)}
                                  onClick={() => {
                                    toggleSampleDroppedAtLab(job.id);
                                    clearJobError(job.id);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2.5 min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                                    job.sampleDroppedAtLab
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <FlaskConical className="w-4 h-4 text-teal-700 shrink-0" />
                                    <span>Sample Dropped at Lab · सैंपल लैब में जमा किया</span>
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${
                                      job.sampleDroppedAtLab
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {job.sampleDroppedAtLab ? 'YES ✓' : 'OFF'}
                                  </span>
                                </button>
                              </div>
                            ) : (
                              /* HOME TECHNICIAN BEFORE & AFTER PHOTO CHECKLIST */
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {/* Before Work Photo */}
                                <div
                                  className={`rounded-xl border p-2.5 ${
                                    job.beforeWorkImage
                                      ? 'border-emerald-200 bg-emerald-50/70'
                                      : 'border-dashed border-slate-300 bg-slate-50/50'
                                  }`}
                                >
                                  {job.beforeWorkImage ? (
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <img
                                          src={job.beforeWorkImage}
                                          alt="Before work"
                                          className="w-9 h-9 rounded-lg object-cover border border-emerald-200 shrink-0"
                                        />
                                        <p className="text-xs font-bold text-emerald-900 truncate">
                                          Before Photo ✓
                                        </p>
                                      </div>
                                      <label className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer shrink-0">
                                        <span>Edit</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="sr-only"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) handlePhotoUpload(job.id, 'before', file);
                                          }}
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <label className="flex flex-col items-center justify-center gap-1 py-1.5 text-center cursor-pointer">
                                      <Camera className="w-4 h-4 text-teal-700" />
                                      <span className="text-xs font-bold text-slate-900">
                                        Before Work Photo *
                                      </span>
                                      <span className="text-[11px] text-slate-500">
                                        काम से पहले की फोटो
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="sr-only"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handlePhotoUpload(job.id, 'before', file);
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>

                                {/* After Work Photo */}
                                <div
                                  className={`rounded-xl border p-2.5 ${
                                    job.afterWorkImage
                                      ? 'border-emerald-200 bg-emerald-50/70'
                                      : 'border-dashed border-slate-300 bg-slate-50/50'
                                  }`}
                                >
                                  {job.afterWorkImage ? (
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <img
                                          src={job.afterWorkImage}
                                          alt="After work"
                                          className="w-9 h-9 rounded-lg object-cover border border-emerald-200 shrink-0"
                                        />
                                        <p className="text-xs font-bold text-emerald-900 truncate">
                                          After Photo ✓
                                        </p>
                                      </div>
                                      <label className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer shrink-0">
                                        <span>Edit</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="sr-only"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) handlePhotoUpload(job.id, 'after', file);
                                          }}
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <label className="flex flex-col items-center justify-center gap-1 py-1.5 text-center cursor-pointer">
                                      <Camera className="w-4 h-4 text-teal-700" />
                                      <span className="text-xs font-bold text-slate-900">
                                        After Work Photo *
                                      </span>
                                      <span className="text-[11px] text-slate-500">
                                        काम के बाद की फोटो
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="sr-only"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handlePhotoUpload(job.id, 'after', file);
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>
                              </div>
                            )}

                            {stepError && (
                              <p role="alert" className="text-xs font-semibold text-red-700">
                                {stepError}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => handleCompleteStep3(job, isLabJob)}
                              className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                readyToComplete
                                  ? 'bg-teal-700 hover:bg-teal-800 text-white'
                                  : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>
                                3. Complete Job · कार्य पूर्ण करें
                              </span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Completed Job Proof Summary & Rating */
                        <div className="space-y-2">
                          {(job.workProofImage || job.beforeWorkImage || job.sampleDroppedAtLab) && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 flex flex-wrap items-center gap-2.5 text-xs">
                              {job.beforeWorkImage && (
                                <img
                                  src={job.beforeWorkImage}
                                  alt="Before work proof"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              )}
                              {job.workProofImage && (
                                <img
                                  src={job.workProofImage}
                                  alt="Work or sample proof"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800">
                                  {job.beforeWorkImage
                                    ? 'Before & After Work Photos Saved ✓'
                                    : job.workProofImage
                                    ? 'Sample Vial Photo Proof Saved ✓'
                                    : 'Completed Visit Verified ✓'}
                                </p>
                                {job.sampleDroppedAtLab && (
                                  <p className="text-[11px] font-semibold text-emerald-700">
                                    Sample Dropped at Lab ✓
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {job.customerRating && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900">Customer Rating</span>
                                <span className="inline-flex items-center gap-0.5">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                      key={s}
                                      className={`w-3.5 h-3.5 ${
                                        s <= job.customerRating!
                                          ? 'fill-amber-400 text-amber-500'
                                          : 'text-slate-300'
                                      }`}
                                    />
                                  ))}
                                </span>
                              </div>
                              {job.customerReview && (
                                <p className="text-slate-700 italic">
                                  &ldquo;{job.customerReview}&rdquo;
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Step 2: Verify Customer 4-Digit OTP & Start Job Modal */}
      {otpModalBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setOtpModalBookingId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="start-otp-title"
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="start-otp-title" className="text-base font-bold text-slate-900">
                    Step 2: Verify Customer OTP
                  </h3>
                  <p className="text-xs text-slate-500">
                    {otpModalBooking.id} · {otpModalBooking.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalBookingId(null)}
                aria-label="Close OTP dialog"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOtpStartSubmit} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Ask <strong>{otpModalBooking.customerName}</strong> for their 4-digit Service
                Verification OTP shown on their receipt or My Dashboard to verify arrival &amp;
                start work.
              </p>

              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setOtpError('');
                }}
                placeholder="••••"
                className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-mono text-2xl tracking-[0.4em] text-center tabular-nums focus:outline-none focus:border-teal-700"
              />

              <p className="text-[11px] text-slate-500 text-center">
                Demo hint: Customer OTP for {otpModalBooking.id} is{' '}
                <span className="font-mono font-bold text-teal-800">
                  {otpModalBooking.serviceOtp}
                </span>
              </p>

              {otpError && (
                <p role="alert" className="text-xs font-semibold text-red-700 text-center">
                  {otpError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOtpModalBookingId(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer"
                >
                  Verify OTP &amp; Start Job
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
