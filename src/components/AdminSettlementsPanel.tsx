import React, { useMemo, useState } from 'react';
import { CheckCircle2, IndianRupee, Phone, ReceiptText } from 'lucide-react';
import { calculateBookingProfit } from '../lib/profit';
import { formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';

export const AdminSettlementsPanel: React.FC = () => {
  const { bookings, services, staff, settlements, settleStaffPayouts } = useQuickCareStore();
  const [notesByStaff, setNotesByStaff] = useState<Record<string, string>>({});

  const staffRows = useMemo(() => {
    return staff.map((member) => {
      const completedUnsettled = bookings.filter(
        (b) => b.assignedStaffId === member.id && b.status === 'Completed' && !b.settledAt
      );
      const completedSettled = bookings.filter(
        (b) => b.assignedStaffId === member.id && b.status === 'Completed' && Boolean(b.settledAt)
      );

      let pendingPayout = 0;
      let pendingBilled = 0;
      let pendingProfit = 0;

      for (const b of completedUnsettled) {
        const p = calculateBookingProfit(b, services);
        pendingPayout += p.baseCost;
        pendingBilled += p.revenue;
        pendingProfit += p.netProfit;
      }

      let settledTotal = 0;
      for (const b of completedSettled) {
        settledTotal += calculateBookingProfit(b, services).baseCost;
      }

      return {
        member,
        pendingBookings: completedUnsettled,
        pendingPayout,
        pendingBilled,
        pendingProfit,
        settledJobsCount: completedSettled.length,
        settledTotal,
      };
    });
  }, [bookings, services, staff]);

  const totals = useMemo(() => {
    const pendingPayout = staffRows.reduce((sum, r) => sum + r.pendingPayout, 0);
    const unsettledJobs = staffRows.reduce((sum, r) => sum + r.pendingBookings.length, 0);
    const settledAmount = settlements.reduce((sum, s) => sum + s.payoutAmount, 0);
    return { pendingPayout, unsettledJobs, settledAmount };
  }, [staffRows, settlements]);

  const handleSettle = (staffId: string) => {
    const note = notesByStaff[staffId] || '';
    settleStaffPayouts(staffId, note);
    setNotesByStaff((prev) => ({ ...prev, [staffId]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Top Settlement Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-amber-200 p-4 sm:p-5">
          <p className="text-xs font-semibold text-amber-800">
            Pending Weekly Payouts · बकाया वेंडर भुगतान
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums mt-1.5">
            {formatINR(totals.pendingPayout)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {totals.unsettledJobs} completed {totals.unsettledJobs === 1 ? 'job' : 'jobs'} awaiting payout
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Settled Payouts · पूर्ण भुगतान
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums mt-1.5">
            {formatINR(totals.settledAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {settlements.length} {settlements.length === 1 ? 'settlement' : 'settlements'} logged
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Settlement Basis · गणना का आधार
          </p>
          <p className="text-sm font-bold text-slate-900 mt-2">
            Base Cost / Vendor Payout per Completed Order
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Automatically synced with Service Manager vendor costs
          </p>
        </div>
      </div>

      {/* Weekly Vendor / Staff Settlement Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Weekly Vendor &amp; Staff Settlement Tracker · साप्ताहिक कमीशन भुगतान
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review pending base-cost payouts for completed bookings and settle weekly via Cash/UPI.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Staff / Vendor</th>
                <th className="py-3 px-4">Unsettled Jobs</th>
                <th className="py-3 px-4 text-right">Customer Billed</th>
                <th className="py-3 px-4 text-right">Pending Payout</th>
                <th className="py-3 px-4 text-right">QuickCare Profit</th>
                <th className="py-3 px-4 text-right">Settle Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm align-top">
              {staffRows.map((row) => (
                <tr key={row.member.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900">{row.member.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className="font-medium text-teal-800">{row.member.role}</span>
                      <span aria-hidden="true"> · </span>
                      <a
                        href={`tel:+91${row.member.phone}`}
                        className="inline-flex items-center gap-0.5 font-mono hover:underline tabular-nums"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{row.member.phone}</span>
                      </a>
                    </p>
                  </td>

                  <td className="py-3.5 px-4">
                    {row.pendingBookings.length === 0 ? (
                      <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>All clear · कोई बकाया नहीं</span>
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800 tabular-nums">
                          {row.pendingBookings.length}{' '}
                          {row.pendingBookings.length === 1 ? 'Completed Job' : 'Completed Jobs'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {row.pendingBookings.map((b) => b.id).join(', ')}
                        </p>
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                    {formatINR(row.pendingBilled)}
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <p
                      className={`font-mono font-bold tabular-nums ${
                        row.pendingPayout > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      {formatINR(row.pendingPayout)}
                    </p>
                    {row.settledTotal > 0 && (
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        Paid: {formatINR(row.settledTotal)}
                      </p>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatINR(row.pendingProfit)}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    {row.pendingBookings.length > 0 ? (
                      <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-2">
                        <input
                          type="text"
                          value={notesByStaff[row.member.id] ?? ''}
                          onChange={(e) =>
                            setNotesByStaff((prev) => ({
                              ...prev,
                              [row.member.id]: e.target.value,
                            }))
                          }
                          placeholder="UPI Ref / Cash note"
                          className="w-36 min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-teal-700"
                        />
                        <button
                          type="button"
                          onClick={() => handleSettle(row.member.id)}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>Mark Settled</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Up to date</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Settlement History Log */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <ReceiptText className="w-4 h-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            Settlement Payout History · भुगतान इतिहास ({settlements.length})
          </h3>
        </div>

        {settlements.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No weekly payouts settled yet. Click &ldquo;Mark Settled&rdquo; on any staff row above once paid.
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
                    <span className="font-mono tabular-nums">{formatTimestamp(item.settledAt)}</span>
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
      </div>
    </div>
  );
};
