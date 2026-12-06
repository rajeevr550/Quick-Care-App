import React, { useMemo } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import { formatINR } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import { ApprovalStatus } from '../types';

function statusTextClass(status: ApprovalStatus): string {
  if (status === 'Approved') return 'text-emerald-700';
  if (status === 'Pending Approval') return 'text-amber-700';
  if (status === 'Rejected') return 'text-red-700';
  return 'text-slate-500';
}

export const AdminApprovalsPanel: React.FC = () => {
  const {
    staff,
    shops,
    categories,
    services,
    setStaffApprovalStatus,
    setShopApprovalStatus,
    reviewPartnerService,
  } = useQuickCareStore();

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

  const totalPending =
    pendingStaff.length + pendingShops.length + pendingPartnerServices.length;

  return (
    <div className="space-y-6">
      {/* SECTION 1: PENDING APPROVALS QUEUE */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pending Approvals (Staff &amp; Shops) · लंबित स्वीकृतियाँ ({totalPending})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Approve, reject, or deactivate Field Technicians, Phlebotomists, Partner Shops, and partner service listings in one click.
              </p>
            </div>
          </div>
        </div>

        {totalPending === 0 ? (
          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 flex items-center gap-3 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              All caught up! No pending Staff, Shop, or Partner Service approvals right now.
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pending Field Staff */}
            {pendingStaff.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Field Staff Applications ({pendingStaff.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingStaff.map((member) => (
                    <div
                      key={member.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800">
                            <Wrench className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {member.specialties?.length
                                ? member.specialties.join(' · ')
                                : member.specialty || member.role}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-amber-700">
                            Pending Approval
                          </span>
                        </div>
                        <p className="text-base font-bold text-slate-900">{member.name}</p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5 font-mono tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-teal-700" />
                          <span>+91 {member.phone}</span>
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {member.area}
                            {member.pincode ? ` (${member.pincode})` : ''}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-amber-200/70">
                        <button
                          type="button"
                          onClick={() => setStaffApprovalStatus(member.id, 'Approved')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Approve Staff</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStaffApprovalStatus(member.id, 'Rejected')}
                          className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Shops */}
            {pendingShops.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Shop / Partner Applications ({pendingShops.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingShops.map((shop) => (
                    <div
                      key={shop.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800">
                            <Store className="w-3.5 h-3.5" />
                            <span>
                              Shop · {categoryNameMap.get(shop.categoryId) || shop.categoryId}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-amber-700">
                            Pending Approval
                          </span>
                        </div>
                        <p className="text-base font-bold text-slate-900">{shop.shopName}</p>
                        <p className="text-xs text-slate-700">Owner: {shop.ownerName}</p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5 font-mono tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-teal-700" />
                          <span>+91 {shop.mobile}</span>
                        </p>
                        <p className="text-xs text-slate-600 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{shop.address}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-amber-200/70">
                        <button
                          type="button"
                          onClick={() => setShopApprovalStatus(shop.id, 'Approved')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Approve Shop</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShopApprovalStatus(shop.id, 'Rejected')}
                          className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Partner Services */}
            {pendingPartnerServices.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Partner Submitted Services ({pendingPartnerServices.length})
                </p>
                <div className="space-y-2">
                  {pendingPartnerServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="text-xs">
                        <p className="text-sm font-bold text-slate-900">{srv.nameEn}</p>
                        <p className="text-slate-600 mt-0.5">
                          Shop: <strong>{srv.partnerShopName}</strong> · Customer Price:{' '}
                          <strong className="font-mono">{formatINR(srv.price)}</strong> · Payout:{' '}
                          <span className="font-mono">{formatINR(srv.baseCost)}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => reviewPartnerService(srv.id, 'Approved')}
                          className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve &amp; Publish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewPartnerService(srv.id, 'Rejected')}
                          className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl border border-red-200 bg-white text-red-700 text-xs font-semibold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 2: ALL REGISTERED SHOPS & STAFF ACCESS CONTROL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* All Partner Shops */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Store className="w-4 h-4 text-teal-700" />
            <span>Registered Partner Shops ({shops.length})</span>
          </h4>
          <div className="divide-y divide-slate-100">
            {shops.map((shop) => (
              <div
                key={shop.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{shop.shopName}</p>
                  <p className="text-xs text-slate-500">
                    {shop.ownerName} · <span className="font-mono">+91 {shop.mobile}</span>
                  </p>
                  <p className={`text-[11px] font-bold mt-0.5 ${statusTextClass(shop.approvalStatus)}`}>
                    {shop.approvalStatus}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {shop.approvalStatus !== 'Approved' && (
                    <button
                      type="button"
                      onClick={() => setShopApprovalStatus(shop.id, 'Approved')}
                      className="min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {shop.approvalStatus === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => setShopApprovalStatus(shop.id, 'Deactivated')}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:text-red-700 hover:border-red-200 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Deactivate</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* All Field Staff Accounts */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-teal-700" />
            <span>Registered Field Staff ({staff.length})</span>
          </h4>
          <div className="divide-y divide-slate-100">
            {staff.map((member) => {
              const status: ApprovalStatus = member.approvalStatus || 'Approved';
              return (
                <div
                  key={member.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {member.specialties?.length
                        ? member.specialties.join(' · ')
                        : member.specialty || member.role}{' '}
                      · <span className="font-mono">+91 {member.phone}</span>
                    </p>
                    <p className={`text-[11px] font-bold mt-0.5 ${statusTextClass(status)}`}>
                      {status}
                      {status === 'Approved'
                        ? member.isOnline
                          ? ' · Online'
                          : ' · Offline'
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {status !== 'Approved' && (
                      <button
                        type="button"
                        onClick={() => setStaffApprovalStatus(member.id, 'Approved')}
                        className="min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => setStaffApprovalStatus(member.id, 'Deactivated')}
                        className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:text-red-700 hover:border-red-200 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Deactivate</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
