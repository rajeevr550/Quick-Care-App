import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Gift,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import { PartnerReferralCode, PartnerReferralType } from '../types';

const PARTNER_TYPES: PartnerReferralType[] = [
  'Doctor / Clinic',
  'Medical Shop',
  'Local Partner',
];

export const AdminPartnerReferralsPanel: React.FC = () => {
  const {
    partnerReferralCodes,
    bookings,
    addPartnerReferralCode,
    updatePartnerReferralCode,
    togglePartnerReferralCodeActive,
    deletePartnerReferralCode,
    settlePartnerReferralCommission,
    pushToast,
  } = useQuickCareStore();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    partnerName: '',
    partnerType: 'Doctor / Clinic' as PartnerReferralType,
    contactPhone: '',
    commissionPercent: '10',
    active: true,
  });

  // Compute live referral stats for every partner code
  const partnerRows = useMemo(() => {
    return partnerReferralCodes.map((partner) => {
      const referredBookings = bookings.filter(
        (b) =>
          b.status !== 'Cancelled' &&
          (b.partnerReferralId === partner.id ||
            (b.referralType === 'partner' &&
              b.referralCode?.toUpperCase() === partner.code.toUpperCase()))
      );
      const completedBookings = referredBookings.filter((b) => b.status === 'Completed');
      const referredRevenue = referredBookings.reduce((sum, b) => sum + b.totalAmount, 0);

      let payableCommission = 0;
      let settledCommission = 0;
      let pendingOrdersCommission = 0;
      let unsettledCompletedCount = 0;

      for (const b of referredBookings) {
        const pct = b.partnerCommissionPercent ?? partner.commissionPercent;
        const comm = Math.round((b.totalAmount * pct) / 100);
        if (b.status === 'Completed') {
          if (b.partnerCommissionSettledAt) {
            settledCommission += comm;
          } else {
            payableCommission += comm;
            unsettledCompletedCount += 1;
          }
        } else {
          pendingOrdersCommission += comm;
        }
      }

      return {
        partner,
        totalOrders: referredBookings.length,
        completedOrders: completedBookings.length,
        referredRevenue,
        payableCommission,
        settledCommission,
        pendingOrdersCommission,
        unsettledCompletedCount,
      };
    });
  }, [partnerReferralCodes, bookings]);

  const summary = useMemo(() => {
    const activeCodes = partnerReferralCodes.filter((p) => p.active).length;
    const totalOrders = partnerRows.reduce((s, r) => s + r.totalOrders, 0);
    const totalRevenue = partnerRows.reduce((s, r) => s + r.referredRevenue, 0);
    const totalPayable = partnerRows.reduce((s, r) => s + r.payableCommission, 0);
    const totalSettled = partnerRows.reduce((s, r) => s + r.settledCommission, 0);
    return { activeCodes, totalOrders, totalRevenue, totalPayable, totalSettled };
  }, [partnerReferralCodes, partnerRows]);

  // Customer Refer & Earn summary strip
  const customerReferralSummary = useMemo(() => {
    const referred = bookings.filter(
      (b) => b.referralType === 'customer' && b.status !== 'Cancelled'
    );
    const rewarded = referred.filter((b) => Boolean(b.referralRewardCredited)).length;
    return { total: referred.length, rewarded };
  }, [bookings]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormError('');
    setForm({
      code: '',
      partnerName: '',
      partnerType: 'Doctor / Clinic',
      contactPhone: '',
      commissionPercent: '10',
      active: true,
    });
    setShowForm(true);
  };

  const openEditForm = (partner: PartnerReferralCode) => {
    setEditingId(partner.id);
    setFormError('');
    setForm({
      code: partner.code,
      partnerName: partner.partnerName,
      partnerType: partner.partnerType,
      contactPhone: partner.contactPhone,
      commissionPercent: String(partner.commissionPercent),
      active: partner.active,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length < 3) {
      setFormError('Code must be at least 3 letters/numbers (e.g. DRSHARMA10).');
      return;
    }
    if (!form.partnerName.trim()) {
      setFormError('Enter clinic, doctor, or medical shop name.');
      return;
    }
    const pct = Math.min(50, Math.max(1, Math.round(Number(form.commissionPercent) || 10)));

    if (editingId) {
      const existing = partnerReferralCodes.find((p) => p.id === editingId);
      if (!existing) return;
      updatePartnerReferralCode({
        ...existing,
        code: cleanCode,
        partnerName: form.partnerName.trim(),
        partnerType: form.partnerType,
        contactPhone: form.contactPhone.replace(/\D/g, '').slice(0, 10),
        commissionPercent: pct,
        active: form.active,
      });
      setShowForm(false);
      setEditingId(null);
      return;
    }

    const res = addPartnerReferralCode({
      code: cleanCode,
      partnerName: form.partnerName.trim(),
      partnerType: form.partnerType,
      contactPhone: form.contactPhone.replace(/\D/g, '').slice(0, 10),
      commissionPercent: pct,
      active: form.active,
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not create partner code.');
      return;
    }
    setShowForm(false);
    setFormError('');
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      pushToast('Partner Code Copied', `Copied ${code} to clipboard`, 'teal');
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      pushToast('Partner Code', code, 'teal');
    }
  };

  const buildPartnerShareUrl = (partner: PartnerReferralCode) => {
    const cleanPhone = partner.contactPhone.replace(/\D/g, '');
    const waTarget = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = [
      `Namaste ${partner.partnerName},`,
      `Your QuickCare Services Sultanganj Referral Code is *${partner.code}* (${partner.commissionPercent}% commission on every completed referred booking).`,
      `Please ask patients/customers to enter *${partner.code}* at checkout for instant tracking.`,
    ].join('\n');
    return waTarget
      ? `https://wa.me/${waTarget}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <section className="space-y-5">
      {/* Header + Create Button */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              Partner / Doctor Referral Codes · क्लिनिक व मेडिकल रेफरल कमीशन
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Create custom commission codes for local clinics, doctors &amp; medical shops and track payable payouts automatically.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showForm ? 'Close Form' : 'Create Partner / Doctor Code'}</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Active Partner Codes</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.activeCodes}
            <span className="text-sm font-normal text-slate-400">
              /{partnerReferralCodes.length}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Customer referrals: {customerReferralSummary.total} ({customerReferralSummary.rewarded}{' '}
            rewarded)
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Referred Orders</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.totalOrders}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Tracked via clinic/shop codes</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Referred Revenue</p>
          <p className="font-mono text-2xl font-bold text-teal-800 tabular-nums mt-1">
            {formatINR(summary.totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Non-cancelled partner bookings</p>
        </div>

        <div className="rounded-2xl bg-white border border-amber-200 p-4">
          <p className="text-xs font-semibold text-amber-800">Payable Commission</p>
          <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {formatINR(summary.totalPayable)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Already settled: {formatINR(summary.totalSettled)}
          </p>
        </div>
      </div>

      {/* Create / Edit Partner Code Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-teal-200 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Partner / Doctor Code' : 'New Partner / Doctor Referral Code'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Doctor / Clinic / Shop Name *
              </label>
              <input
                type="text"
                required
                value={form.partnerName}
                onChange={(e) => {
                  setForm((f) => ({ ...f, partnerName: e.target.value }));
                  setFormError('');
                }}
                placeholder="e.g. Dr. R. K. Sharma Clinic"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Partner Type
              </label>
              <select
                value={form.partnerType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, partnerType: e.target.value as PartnerReferralType }))
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
              >
                {PARTNER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Referral Code *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => {
                  setForm((f) => ({
                    ...f,
                    code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                  }));
                  setFormError('');
                }}
                placeholder="DRSHARMA10"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Commission % (1–50) *
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={form.commissionPercent}
                onChange={(e) => setForm((f) => ({ ...f, commissionPercent: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Partner WhatsApp / Mobile (Optional)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.contactPhone}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    contactPhone: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="9835012345"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex items-end justify-end">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{editingId ? 'Save Partner Changes' : 'Save Partner Code'}</span>
              </button>
            </div>
          </div>

          {formError && <p className="text-xs font-semibold text-red-700">{formError}</p>}
        </form>
      )}

      {/* Partner Codes Directory & Commission Tracker */}
      {partnerRows.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">No Partner / Doctor Codes yet</p>
          <p className="text-xs text-slate-500">
            Create codes for local clinics and medical shops to track referrals and commission payouts.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Code &amp; Share</th>
                    <th className="py-3 px-4">Partner / Clinic</th>
                    <th className="py-3 px-4 text-right">Commission %</th>
                    <th className="py-3 px-4 text-right">Referred Orders</th>
                    <th className="py-3 px-4 text-right">Revenue (₹)</th>
                    <th className="py-3 px-4 text-right">Payable / Settled</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {partnerRows.map(
                    ({
                      partner,
                      totalOrders,
                      completedOrders,
                      referredRevenue,
                      payableCommission,
                      settledCommission,
                      pendingOrdersCommission,
                      unsettledCompletedCount,
                    }) => (
                      <tr key={partner.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-teal-800">
                              {partner.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(partner.code)}
                              aria-label={`Copy ${partner.code}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                            >
                              {copiedCode === partner.code ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={buildPartnerShareUrl(partner)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Share ${partner.code} on WhatsApp`}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">{partner.partnerName}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {partner.partnerType}
                            {partner.contactPhone ? ` · +91 ${partner.contactPhone}` : ''}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {partner.commissionPercent}%
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                          <p className="font-semibold">{totalOrders}</p>
                          <p className="text-[11px] text-slate-500">
                            {completedOrders} completed
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatINR(referredRevenue)}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                          <p
                            className={`font-bold ${
                              payableCommission > 0 ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatINR(payableCommission)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Paid: {formatINR(settledCommission)}
                            {pendingOrdersCommission > 0
                              ? ` · Est: +${formatINR(pendingOrdersCommission)}`
                              : ''}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={partner.active}
                            onClick={() => togglePartnerReferralCodeActive(partner.id)}
                            className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                partner.active ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                  partner.active ? 'translate-x-4.5' : 'translate-x-1'
                                }`}
                              />
                            </span>
                            <span
                              className={partner.active ? 'text-emerald-700' : 'text-slate-500'}
                            >
                              {partner.active ? 'Active' : 'Paused'}
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {unsettledCompletedCount > 0 && (
                              <button
                                type="button"
                                onClick={() => settlePartnerReferralCommission(partner.id)}
                                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditForm(partner)}
                              aria-label={`Edit ${partner.partnerName}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-teal-800 hover:border-teal-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePartnerReferralCode(partner.id)}
                              aria-label={`Delete ${partner.partnerName}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:border-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden space-y-3">
            {partnerRows.map(
              ({
                partner,
                totalOrders,
                completedOrders,
                referredRevenue,
                payableCommission,
                settledCommission,
                unsettledCompletedCount,
              }) => (
                <article
                  key={partner.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-teal-800">
                          {partner.code}
                        </span>
                        <span className="text-xs font-mono font-semibold text-slate-600">
                          {partner.commissionPercent}% commission
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5 truncate">
                        {partner.partnerName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {partner.partnerType}
                        {partner.contactPhone ? ` · +91 ${partner.contactPhone}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={partner.active}
                      onClick={() => togglePartnerReferralCodeActive(partner.id)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${
                        partner.active ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          partner.active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {totalOrders}
                      </p>
                      <p className="text-[11px] text-slate-500">{completedOrders} Done</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold text-teal-800 tabular-nums">
                        {formatINR(referredRevenue)}
                      </p>
                      <p className="text-[11px] text-slate-500">Revenue</p>
                    </div>
                    <div>
                      <p
                        className={`font-mono text-sm font-bold tabular-nums ${
                          payableCommission > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(payableCommission)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Paid {formatINR(settledCommission)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {unsettledCompletedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => settlePartnerReferralCommission(partner.id)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Paid ({formatINR(payableCommission)})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyCode(partner.code)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-teal-700" />
                      <span>{copiedCode === partner.code ? 'Copied' : 'Copy Code'}</span>
                    </button>
                    <a
                      href={buildPartnerShareUrl(partner)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#15803d] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    {partner.contactPhone && (
                      <a
                        href={`tel:+91${partner.contactPhone}`}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <Phone className="w-3.5 h-3.5 text-teal-700" />
                        <span>Call</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditForm(partner)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePartnerReferralCode(partner.id)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              )
            )}
          </div>
        </>
      )}
    </section>
  );
};
