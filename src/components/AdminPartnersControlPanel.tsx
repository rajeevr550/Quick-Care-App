import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Edit3,
  IndianRupee,
  MapPin,
  Phone,
  ReceiptText,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { calculateBookingProfit } from '../lib/profit';
import { formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  ApprovalStatus,
  DEFAULT_USER_PIN,
  STAFF_SPECIALTIES,
  ShopPartner,
  StaffMember,
  StaffRole,
  isLabOrNursingStaff,
  isValidSixDigitPin,
  normalizeSixDigitPin,
} from '../types';

function statusTextClass(status: ApprovalStatus): string {
  if (status === 'Approved') return 'text-emerald-700';
  if (status === 'Pending Approval') return 'text-amber-700';
  if (status === 'Rejected') return 'text-red-700';
  return 'text-slate-500';
}

export const AdminPartnersControlPanel: React.FC = () => {
  const {
    staff,
    shops,
    categories,
    services,
    bookings,
    settlements,
    addStaff,
    updateStaffDetails,
    deleteStaff,
    setStaffApprovalStatus,
    updateShopDetails,
    deleteShop,
    setShopApprovalStatus,
    reviewPartnerService,
    settleStaffPayouts,
    settleShopPayouts,
  } = useQuickCareStore();

  const [sectionView, setSectionView] = useState<'all' | 'staff' | 'shops' | 'history'>('all');
  const [notesByPartner, setNotesByPartner] = useState<Record<string, string>>({});

  // Add New Staff Modal
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    phone: '',
    area: 'Sultanganj Town',
    pincode: '813213',
    pin: DEFAULT_USER_PIN,
    specialties: [STAFF_SPECIALTIES[0]] as string[],
  });
  const [staffModalError, setStaffModalError] = useState('');

  // Edit Staff Modal
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffEditForm, setStaffEditForm] = useState({
    name: '',
    phone: '',
    area: '',
    pincode: '',
    pin: DEFAULT_USER_PIN,
    specialties: [] as string[],
  });

  // Edit Shop Modal
  const [editingShop, setEditingShop] = useState<ShopPartner | null>(null);
  const [shopEditForm, setShopEditForm] = useState({
    shopName: '',
    ownerName: '',
    mobile: '',
    address: '',
    pincode: '',
    pin: DEFAULT_USER_PIN,
    commissionPercent: '15',
  });
  const [shopModalError, setShopModalError] = useState('');

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'staff' | 'shop';
    id: string;
    label: string;
  } | null>(null);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, `${c.icon} ${c.nameEn}`);
    }
    return map;
  }, [categories]);

  const pendingStaff = useMemo(
    () => staff.filter((s) => (s.approvalStatus || 'Approved') === 'Pending Approval'),
    [staff]
  );

  const pendingShops = useMemo(
    () => shops.filter((s) => s.approvalStatus === 'Pending Approval'),
    [shops]
  );

  const pendingPartnerServices = useMemo(
    () => services.filter((s) => s.partnerShopId && s.approvalStatus === 'Pending Review'),
    [services]
  );

  const totalPendingApprovals =
    pendingStaff.length + pendingShops.length + pendingPartnerServices.length;

  // Compute Cash-in-Hand vs Payout metrics per Field Staff
  const staffFinanceRows = useMemo(() => {
    return staff.map((member) => {
      const completedUnsettled = bookings.filter(
        (b) => b.assignedStaffId === member.id && b.status === 'Completed' && !b.settledAt
      );
      const completedSettled = bookings.filter(
        (b) => b.assignedStaffId === member.id && b.status === 'Completed' && Boolean(b.settledAt)
      );
      const activeJobs = bookings.filter(
        (b) => b.assignedStaffId === member.id && b.status === 'Assigned'
      ).length;

      let cashInHand = 0;
      let pendingPayout = 0;
      let pendingBilled = 0;

      for (const b of completedUnsettled) {
        const p = calculateBookingProfit(b, services);
        pendingPayout += p.baseCost;
        pendingBilled += p.revenue;
        if (b.paymentMode === 'Cash / UPI on Visit') {
          cashInHand += b.totalAmount;
        }
      }

      let settledTotal = 0;
      for (const b of completedSettled) {
        settledTotal += calculateBookingProfit(b, services).baseCost;
      }

      return {
        member,
        activeJobs,
        unsettledBookings: completedUnsettled,
        cashInHand,
        pendingPayout,
        pendingBilled,
        settledTotal,
        netDelta: pendingPayout - cashInHand, // positive: Admin pays staff; negative: Staff submits cash to Admin
      };
    });
  }, [staff, bookings, services]);

  // Compute Cash-in-Hand vs Commission Payout metrics per Shop Partner
  const shopFinanceRows = useMemo(() => {
    return shops.map((shop) => {
      const completedUnsettled = bookings.filter(
        (b) => b.partnerShopId === shop.id && b.status === 'Completed' && !b.settledAt
      );
      const completedSettled = bookings.filter(
        (b) => b.partnerShopId === shop.id && b.status === 'Completed' && Boolean(b.settledAt)
      );

      let cashInHand = 0;
      let pendingBilled = 0;
      let pendingPayout = 0;

      for (const b of completedUnsettled) {
        pendingBilled += b.totalAmount;
        const commissionAmt = Math.round((b.totalAmount * (shop.commissionPercent || 0)) / 100);
        pendingPayout += Math.max(0, b.totalAmount - commissionAmt);
        if (b.paymentMode === 'Cash / UPI on Visit') {
          cashInHand += b.totalAmount;
        }
      }

      let settledTotal = 0;
      for (const b of completedSettled) {
        const commissionAmt = Math.round((b.totalAmount * (shop.commissionPercent || 0)) / 100);
        settledTotal += Math.max(0, b.totalAmount - commissionAmt);
      }

      return {
        shop,
        unsettledBookings: completedUnsettled,
        cashInHand,
        pendingBilled,
        pendingPayout,
        settledTotal,
        netDelta: pendingPayout - cashInHand,
      };
    });
  }, [shops, bookings]);

  const financeSummary = useMemo(() => {
    const totalCashInHand =
      staffFinanceRows.reduce((s, r) => s + r.cashInHand, 0) +
      shopFinanceRows.reduce((s, r) => s + r.cashInHand, 0);
    const totalPendingPayout =
      staffFinanceRows.reduce((s, r) => s + r.pendingPayout, 0) +
      shopFinanceRows.reduce((s, r) => s + r.pendingPayout, 0);
    const totalSettled = settlements.reduce((s, item) => s + item.payoutAmount, 0);
    return { totalCashInHand, totalPendingPayout, totalSettled };
  }, [staffFinanceRows, shopFinanceRows, settlements]);

  const openEditStaff = (member: StaffMember) => {
    const existingSkills =
      member.specialties && member.specialties.length > 0
        ? member.specialties
        : member.specialty
        ? member.specialty
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [member.role === 'Phlebotomist' ? STAFF_SPECIALTIES[0] : STAFF_SPECIALTIES[2]];
    setStaffModalError('');
    setEditingStaff(member);
    setStaffEditForm({
      name: member.name,
      phone: member.phone,
      area: member.area,
      pincode: member.pincode || '813213',
      pin: normalizeSixDigitPin(member.pin, DEFAULT_USER_PIN),
      specialties: existingSkills,
    });
  };

  const handleSaveStaffEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffModalError('');
    if (!editingStaff || !staffEditForm.name.trim()) return;
    const cleanPhone = staffEditForm.phone.replace(/\D/g, '').slice(0, 10);
    if (cleanPhone.length !== 10) {
      setStaffModalError('Enter a valid 10-digit mobile number.');
      return;
    }
    const cleanPin = staffEditForm.pin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanPin)) {
      setStaffModalError('Staff Login PIN must be exactly 6 numeric digits.');
      return;
    }

    updateStaffDetails(editingStaff.id, {
      name: staffEditForm.name.trim(),
      phone: cleanPhone,
      area: staffEditForm.area.trim() || 'Sultanganj',
      pincode: staffEditForm.pincode.replace(/\D/g, '').slice(0, 6) || '813213',
      pin: cleanPin,
      specialties:
        staffEditForm.specialties.length > 0
          ? staffEditForm.specialties
          : [STAFF_SPECIALTIES[0]],
    });
    setEditingStaff(null);
  };

  const handleAddStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffModalError('');
    const cleanPhone = newStaffForm.phone.replace(/\D/g, '').slice(0, 10);
    if (!newStaffForm.name.trim() || cleanPhone.length !== 10) {
      setStaffModalError('Enter staff name and a valid 10-digit mobile number.');
      return;
    }
    const cleanPin = newStaffForm.pin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanPin)) {
      setStaffModalError('Staff Login PIN must be exactly 6 numeric digits.');
      return;
    }
    const skills =
      newStaffForm.specialties.length > 0
        ? newStaffForm.specialties
        : [STAFF_SPECIALTIES[0]];
    const role: StaffRole = isLabOrNursingStaff({
      role: 'Technician',
      specialties: skills,
      specialty: skills.join(', '),
    })
      ? 'Phlebotomist'
      : 'Technician';

    addStaff({
      name: newStaffForm.name.trim(),
      role,
      specialty: skills.join(', '),
      specialties: skills,
      phone: cleanPhone,
      area: newStaffForm.area.trim() || 'Sultanganj Town',
      pincode: newStaffForm.pincode.replace(/\D/g, '').slice(0, 6) || '813213',
      pin: cleanPin,
      approvalStatus: 'Approved',
      isOnline: true,
      active: true,
    });
    setAddStaffOpen(false);
    setStaffModalError('');
    setNewStaffForm({
      name: '',
      phone: '',
      area: 'Sultanganj Town',
      pincode: '813213',
      pin: DEFAULT_USER_PIN,
      specialties: [STAFF_SPECIALTIES[0]],
    });
  };

  const openEditShop = (shop: ShopPartner) => {
    setShopModalError('');
    setEditingShop(shop);
    setShopEditForm({
      shopName: shop.shopName,
      ownerName: shop.ownerName,
      mobile: shop.mobile,
      address: shop.address,
      pincode: shop.pincode || '813213',
      pin: normalizeSixDigitPin(shop.pin, DEFAULT_USER_PIN),
      commissionPercent: String(shop.commissionPercent ?? 15),
    });
  };

  const handleSaveShopEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setShopModalError('');
    if (!editingShop || !shopEditForm.shopName.trim()) return;
    const cleanMobile = shopEditForm.mobile.replace(/\D/g, '').slice(0, 10);
    if (cleanMobile.length !== 10) {
      setShopModalError('Enter a valid 10-digit mobile number.');
      return;
    }
    const cleanPin = shopEditForm.pin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanPin)) {
      setShopModalError('Shop Login PIN must be exactly 6 numeric digits.');
      return;
    }

    updateShopDetails(editingShop.id, {
      shopName: shopEditForm.shopName.trim(),
      ownerName: shopEditForm.ownerName.trim() || editingShop.ownerName,
      mobile: cleanMobile,
      address: shopEditForm.address.trim() || editingShop.address,
      pincode: shopEditForm.pincode.replace(/\D/g, '').slice(0, 6) || '813213',
      pin: cleanPin,
      commissionPercent: Math.min(50, Math.max(0, Number(shopEditForm.commissionPercent) || 0)),
    });
    setEditingShop(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'staff') {
      deleteStaff(deleteTarget.id);
    } else {
      deleteShop(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* TOP SETTLEMENT & PARTNER KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-amber-200 p-4">
          <p className="text-xs font-semibold text-amber-800">
            Unsettled Commission / Payouts · बकाया भुगतान
          </p>
          <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {formatINR(financeSummary.totalPendingPayout)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Pending across Field Staff &amp; Partner Shops
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-600">
            Staff / Shop Cash-in-Hand · हाथ में नकद राशि
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatINR(financeSummary.totalCashInHand)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Collected via Cash/UPI on Visit (unsettled orders)
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-600">
            Total Settled to Date · कुल निपटाया गया भुगतान
          </p>
          <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatINR(financeSummary.totalSettled)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {settlements.length} {settlements.length === 1 ? 'settlement' : 'settlements'} logged
          </p>
        </div>
      </div>

      {/* SUB-FILTER TOOLBAR + ADD STAFF CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: `All (${staff.length + shops.length})` },
              { id: 'staff', label: `Field Staff (${staff.length})` },
              { id: 'shops', label: `Shop Partners (${shops.length})` },
              { id: 'history', label: `Settlement History (${settlements.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSectionView(item.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sectionView === item.id
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAddStaffOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>+ Add Field Staff · नया स्टाफ</span>
        </button>
      </div>

      {/* SECTION 1: PENDING APPROVALS QUEUE (Always shown on 'all' or if items pending) */}
      {sectionView !== 'history' && totalPendingApprovals > 0 && (
        <section className="rounded-2xl bg-white border border-amber-300 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pending Approvals Queue · लंबित स्वीकृतियाँ ({totalPendingApprovals})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Review new Staff, Shop Partner registrations, and Partner-submitted services.
              </p>
            </div>
          </div>

          {pendingStaff.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingStaff.map((member) => (
                <div
                  key={member.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-teal-800 inline-flex items-center gap-1">
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          {member.specialties?.length
                            ? member.specialties.join(' · ')
                            : member.specialty || member.role}
                        </span>
                      </span>
                      <span className="font-bold text-amber-700">Pending</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{member.name}</p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums">
                      +91 {member.phone} · {member.area}
                      {member.pincode ? ` (${member.pincode})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-amber-200/70">
                    <button
                      type="button"
                      onClick={() => setStaffApprovalStatus(member.id, 'Approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1 min-h-[38px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffApprovalStatus(member.id, 'Rejected')}
                      className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingShops.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingShops.map((shop) => (
                <div
                  key={shop.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-teal-800 inline-flex items-center gap-1">
                        <Store className="w-3.5 h-3.5" />
                        <span>{categoryNameMap.get(shop.categoryId) || shop.categoryId}</span>
                      </span>
                      <span className="font-bold text-amber-700">Pending Shop</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{shop.shopName}</p>
                    <p className="text-xs text-slate-600">
                      Owner: {shop.ownerName} · <span className="font-mono">+91 {shop.mobile}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {shop.address}
                      {shop.pincode ? ` (${shop.pincode})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-amber-200/70">
                    <button
                      type="button"
                      onClick={() => setShopApprovalStatus(shop.id, 'Approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1 min-h-[38px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Shop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopApprovalStatus(shop.id, 'Rejected')}
                      className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingPartnerServices.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Partner-Submitted Services ({pendingPartnerServices.length})
              </p>
              {pendingPartnerServices.map((srv) => (
                <div
                  key={srv.id}
                  className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="text-xs">
                    <p className="text-sm font-bold text-slate-900">{srv.nameEn}</p>
                    <p className="text-slate-600">
                      Shop: <strong>{srv.partnerShopName}</strong> · Price:{' '}
                      <strong className="font-mono">{formatINR(srv.price)}</strong> · Payout:{' '}
                      <span className="font-mono">{formatINR(srv.baseCost)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => reviewPartnerService(srv.id, 'Approved')}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewPartnerService(srv.id, 'Rejected')}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: FIELD STAFF DIRECTORY + AREA/PINCODE + CASH/PAYOUT SETTLEMENT */}
      {(sectionView === 'all' || sectionView === 'staff') && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-teal-700" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Field Staff Accounts &amp; Payout Settlements · फील्ड स्टाफ ({staff.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Approve, suspend, edit service areas/pincodes, or settle Cash-in-Hand vs Payouts.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {staffFinanceRows.map((row) => {
              const member = row.member;
              const status: ApprovalStatus = member.approvalStatus || 'Approved';
              const hasUnsettled = row.unsettledBookings.length > 0;

              return (
                <div key={member.id} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/50">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    {/* Left: Profile & Service Area */}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm sm:text-base font-bold text-slate-900">
                          {member.name}
                        </p>
                        <span className={`text-xs font-bold ${statusTextClass(status)}`}>
                          {status}
                          {status === 'Approved'
                            ? member.isOnline
                              ? ' · Online'
                              : ' · Offline'
                            : ''}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600">
                        {member.specialties?.length
                          ? member.specialties.join(' · ')
                          : member.specialty || member.role}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-0.5">
                        <a
                          href={`tel:+91${member.phone}`}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-teal-800 hover:underline tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>+91 {member.phone}</span>
                        </a>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {member.area}
                            {member.pincode ? ` · PIN ${member.pincode}` : ''}
                          </span>
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          Active Jobs: <strong className="text-slate-800">{row.activeJobs}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Right: Account Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => setStaffApprovalStatus(member.id, 'Approved')}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => setStaffApprovalStatus(member.id, 'Deactivated')}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:text-amber-800 hover:border-amber-300 hover:bg-amber-50 text-xs font-semibold cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      )}
                      {status === 'Pending Approval' && (
                        <button
                          type="button"
                          onClick={() => setStaffApprovalStatus(member.id, 'Rejected')}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditStaff(member)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Area</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'staff',
                            id: member.id,
                            label: member.name,
                          })
                        }
                        aria-label={`Delete staff ${member.name}`}
                        className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Cash-in-Hand vs Payout Settlement Bar */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                      <div>
                        <span className="text-slate-500 block">Unsettled Jobs</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {row.unsettledBookings.length}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Cash-in-Hand</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatINR(row.cashInHand)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Commission / Payout Due</span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            row.pendingPayout > 0 ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {formatINR(row.pendingPayout)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Net Settlement</span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            row.netDelta > 0
                              ? 'text-teal-800'
                              : row.netDelta < 0
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {!hasUnsettled
                            ? 'Settled ✓'
                            : row.netDelta > 0
                            ? `Pay Staff ${formatINR(row.netDelta)}`
                            : row.netDelta < 0
                            ? `Collect Cash ${formatINR(Math.abs(row.netDelta))}`
                            : 'Even (₹0)'}
                        </span>
                      </div>
                    </div>

                    {hasUnsettled ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={notesByPartner[member.id] ?? ''}
                          onChange={(e) =>
                            setNotesByPartner((prev) => ({
                              ...prev,
                              [member.id]: e.target.value,
                            }))
                          }
                          placeholder="UPI Ref / Cash note"
                          className="w-36 min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-teal-700"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            settleStaffPayouts(member.id, notesByPartner[member.id] || '');
                            setNotesByPartner((prev) => ({ ...prev, [member.id]: '' }));
                          }}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>Mark Settled</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          All clear
                          {row.settledTotal > 0 ? ` · Paid ${formatINR(row.settledTotal)}` : ''}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 3: PARTNER SHOPS DIRECTORY + AREA/PINCODE + CASH/PAYOUT SETTLEMENT */}
      {(sectionView === 'all' || sectionView === 'shops') && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Store className="w-4 h-4 text-teal-700" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Shop &amp; Lab Partner Vendors · पार्टनर दुकानें ({shops.length})
              </h3>
              <p className="text-xs text-slate-500">
                Manage shop approvals, commission %, service areas/pincodes, and vendor settlements.
              </p>
            </div>
          </div>

          {shops.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No shop partners registered yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {shopFinanceRows.map((row) => {
                const shop = row.shop;
                const hasUnsettled = row.unsettledBookings.length > 0;

                return (
                  <div key={shop.id} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/50">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm sm:text-base font-bold text-slate-900">
                            {shop.shopName}
                          </p>
                          <span className={`text-xs font-bold ${statusTextClass(shop.approvalStatus)}`}>
                            {shop.approvalStatus}
                          </span>
                          <span className="text-xs font-mono text-slate-600 tabular-nums">
                            · {shop.commissionPercent}% platform fee
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Owner: <strong>{shop.ownerName}</strong> ·{' '}
                          {categoryNameMap.get(shop.categoryId) || shop.categoryId}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <a
                            href={`tel:+91${shop.mobile}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-teal-800 hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>+91 {shop.mobile}</span>
                          </a>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              {shop.address}
                              {shop.pincode ? ` · PIN ${shop.pincode}` : ''}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {shop.approvalStatus !== 'Approved' && (
                          <button
                            type="button"
                            onClick={() => setShopApprovalStatus(shop.id, 'Approved')}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {shop.approvalStatus === 'Approved' && (
                          <button
                            type="button"
                            onClick={() => setShopApprovalStatus(shop.id, 'Deactivated')}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:text-amber-800 hover:border-amber-300 hover:bg-amber-50 text-xs font-semibold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Suspend</span>
                          </button>
                        )}
                        {shop.approvalStatus === 'Pending Approval' && (
                          <button
                            type="button"
                            onClick={() => setShopApprovalStatus(shop.id, 'Rejected')}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditShop(shop)}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Shop</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'shop',
                              id: shop.id,
                              label: shop.shopName,
                            })
                          }
                          aria-label={`Delete shop ${shop.shopName}`}
                          className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Shop Settlement Bar */}
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                        <div>
                          <span className="text-slate-500 block">Unsettled Orders</span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {row.unsettledBookings.length}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Cash-in-Hand</span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {formatINR(row.cashInHand)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Net Shop Payout</span>
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              row.pendingPayout > 0 ? 'text-amber-700' : 'text-slate-500'
                            }`}
                          >
                            {formatINR(row.pendingPayout)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Status</span>
                          <span className="font-mono font-bold text-teal-800 tabular-nums">
                            {!hasUnsettled
                              ? 'Settled ✓'
                              : row.netDelta >= 0
                              ? `Pay Shop ${formatINR(row.netDelta)}`
                              : `Collect Fee ${formatINR(Math.abs(row.netDelta))}`}
                          </span>
                        </div>
                      </div>

                      {hasUnsettled ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={notesByPartner[shop.id] ?? ''}
                            onChange={(e) =>
                              setNotesByPartner((prev) => ({
                                ...prev,
                                [shop.id]: e.target.value,
                              }))
                            }
                            placeholder="UPI / Settlement note"
                            className="w-36 min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-teal-700"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              settleShopPayouts(shop.id, notesByPartner[shop.id] || '');
                              setNotesByPartner((prev) => ({ ...prev, [shop.id]: '' }));
                            }}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <IndianRupee className="w-3.5 h-3.5" />
                            <span>Mark Settled</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            All clear
                            {row.settledTotal > 0 ? ` · Paid ${formatINR(row.settledTotal)}` : ''}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 4: SETTLEMENT PAYOUT HISTORY */}
      {(sectionView === 'all' || sectionView === 'history') && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Settlement Payout History · भुगतान इतिहास ({settlements.length})
            </h3>
          </div>
          {settlements.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No payouts settled yet. Click &ldquo;Mark Settled&rdquo; on any staff or shop above once settled.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {settlements.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-teal-800">{item.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{item.staffName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.staffRole}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimestamp(item.settledAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Jobs: <span className="font-mono">{item.bookingIds.join(', ')}</span>
                      {item.note ? ` · Note: ${item.note}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                    {formatINR(item.payoutAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* MODAL: ADD FIELD STAFF */}
      {addStaffOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setAddStaffOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Add Field Staff · नया फील्ड स्टाफ जोड़ें
              </h3>
              <button
                type="button"
                onClick={() => setAddStaffOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddStaffSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newStaffForm.name}
                  onChange={(e) => setNewStaffForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Amit Kumar"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    10-Digit Mobile *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={newStaffForm.phone}
                    onChange={(e) =>
                      setNewStaffForm((f) => ({
                        ...f,
                        phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                      }))
                    }
                    placeholder="9835012345"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Login PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={newStaffForm.pin}
                    onChange={(e) => {
                      setStaffModalError('');
                      setNewStaffForm((f) => ({
                        ...f,
                        pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }));
                    }}
                    placeholder="123456"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.25em] tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Area / Villages *
                  </label>
                  <input
                    type="text"
                    required
                    value={newStaffForm.area}
                    onChange={(e) => setNewStaffForm((f) => ({ ...f, area: e.target.value }))}
                    placeholder="Sultanganj, Akbar Nagar"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={newStaffForm.pincode}
                    onChange={(e) =>
                      setNewStaffForm((f) => ({
                        ...f,
                        pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Skills / Specialties
                </label>
                <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                  {STAFF_SPECIALTIES.map((skill) => {
                    const checked = newStaffForm.specialties.includes(skill);
                    return (
                      <label
                        key={skill}
                        className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewStaffForm((prev) => ({
                              ...prev,
                              specialties: checked
                                ? prev.specialties.filter((s) => s !== skill)
                                : [...prev.specialties, skill],
                            }))
                          }
                          className="accent-teal-700"
                        />
                        <span>{skill}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {staffModalError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {staffModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setAddStaffOpen(false);
                    setStaffModalError('');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  Add &amp; Approve Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT STAFF AREA / PINCODE / SKILLS */}
      {editingStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setEditingStaff(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit Staff Area &amp; Details · स्टाफ विवरण बदलें
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaffEdit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Staff Name *
                </label>
                <input
                  type="text"
                  required
                  value={staffEditForm.name}
                  onChange={(e) => setStaffEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={staffEditForm.phone}
                    onChange={(e) => {
                      setStaffModalError('');
                      setStaffEditForm((f) => ({
                        ...f,
                        phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                      }));
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Login PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={staffEditForm.pin}
                    onChange={(e) => {
                      setStaffModalError('');
                      setStaffEditForm((f) => ({
                        ...f,
                        pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }));
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.25em] tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Service Areas *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffEditForm.area}
                    onChange={(e) => setStaffEditForm((f) => ({ ...f, area: e.target.value }))}
                    placeholder="Sultanganj, Asarganj, Shahkund"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={staffEditForm.pincode}
                    onChange={(e) =>
                      setStaffEditForm((f) => ({
                        ...f,
                        pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Specialties
                </label>
                <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                  {STAFF_SPECIALTIES.map((skill) => {
                    const checked = staffEditForm.specialties.includes(skill);
                    return (
                      <label
                        key={skill}
                        className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setStaffEditForm((prev) => ({
                              ...prev,
                              specialties: checked
                                ? prev.specialties.filter((s) => s !== skill)
                                : [...prev.specialties, skill],
                            }))
                          }
                          className="accent-teal-700"
                        />
                        <span>{skill}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {staffModalError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {staffModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingStaff(null);
                    setStaffModalError('');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT SHOP AREA / PINCODE / COMMISSION */}
      {editingShop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setEditingShop(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit Partner Shop · पार्टनर दुकान बदलें
              </h3>
              <button
                type="button"
                onClick={() => setEditingShop(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveShopEdit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shop Name *
                </label>
                <input
                  type="text"
                  required
                  value={shopEditForm.shopName}
                  onChange={(e) => setShopEditForm((f) => ({ ...f, shopName: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={shopEditForm.ownerName}
                    onChange={(e) => setShopEditForm((f) => ({ ...f, ownerName: e.target.value }))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={shopEditForm.mobile}
                    onChange={(e) =>
                      setShopEditForm((f) => ({
                        ...f,
                        mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shop Address / Service Area *
                </label>
                <input
                  type="text"
                  required
                  value={shopEditForm.address}
                  onChange={(e) => setShopEditForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={shopEditForm.pincode}
                    onChange={(e) =>
                      setShopEditForm((f) => ({
                        ...f,
                        pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={shopEditForm.pin}
                    onChange={(e) => {
                      setShopModalError('');
                      setShopEditForm((f) => ({
                        ...f,
                        pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }));
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.2em] tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Commission (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={shopEditForm.commissionPercent}
                    onChange={(e) =>
                      setShopEditForm((f) => ({ ...f, commissionPercent: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              {shopModalError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {shopModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingShop(null);
                    setShopModalError('');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  Save Shop Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Delete {deleteTarget.type === 'staff' ? 'Field Staff' : 'Shop Partner'}?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  <strong className="text-slate-900">{deleteTarget.label}</strong> will be
                  permanently removed from the platform.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[38px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Yes, Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
