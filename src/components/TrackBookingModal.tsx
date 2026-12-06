import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  KeyRound,
  MapPin,
  MessageSquareText,
  Phone,
  Receipt,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { formatDisplayDate, formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import { BookingRecord } from '../types';

interface TrackBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInvoice?: (booking: BookingRecord) => void;
  initialQuery?: string;
}

const STATUS_STEPS = [
  { key: 'Pending', labelEn: 'Pending', labelHi: 'बुकिंग दर्ज' },
  { key: 'Assigned', labelEn: 'Assigned', labelHi: 'स्टाफ अलॉट' },
  { key: 'Completed', labelEn: 'Completed', labelHi: 'सेवा पूर्ण' },
] as const;

function getStepIndex(status: BookingRecord['status']): number {
  if (status === 'Pending') return 0;
  if (status === 'Assigned') return 1;
  if (status === 'Completed') return 2;
  return -1;
}

export const TrackBookingModal: React.FC<TrackBookingModalProps> = ({
  isOpen,
  onClose,
  onOpenInvoice,
  initialQuery = '',
}) => {
  const { bookings, staff, smsLogs } = useQuickCareStore();
  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);

  const matchedBookings = useMemo(() => {
    const q = submittedQuery.trim().toLowerCase();
    if (!q) return [];
    const numericQ = q.replace(/\D/g, '');
    return bookings.filter((b) => {
      if (b.id.toLowerCase().includes(q)) return true;
      if (numericQ.length >= 4 && b.mobile.replace(/\D/g, '').includes(numericQ)) return true;
      return false;
    });
  }, [bookings, submittedQuery]);

  if (!isOpen) return null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(query);
  };

  const sampleMobiles = Array.from(new Set(bookings.map((b) => b.mobile))).slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Bookings &amp; Reports</h2>
            <p className="text-xs text-slate-500">
              मेरी बुकिंग, लाइव स्टेटस, सेवा OTP और लैब रिपोर्ट डाउनलोड करें
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close my bookings and reports drawer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          <form onSubmit={handleSearch} className="space-y-3">
            <label htmlFor="track-query" className="block text-sm font-medium text-slate-800">
              Enter 10-Digit Mobile Number or Booking ID · मोबाइल नंबर या बुकिंग आईडी दर्ज करें
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="track-query"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. 9835011223 or QC-1001"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                View · देखें
              </button>
            </div>

            {sampleMobiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
                <span>Demo Mobile Numbers · नमूना नंबर:</span>
                {sampleMobiles.map((mob) => (
                  <button
                    key={mob}
                    type="button"
                    onClick={() => {
                      setQuery(mob);
                      setSubmittedQuery(mob);
                    }}
                    className="font-mono font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer tabular-nums"
                  >
                    {mob}
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Empty State before search */}
          {submittedQuery.trim() === '' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                View your booking history, 4-digit Service OTP &amp; PDF Reports
              </p>
              <p className="text-xs text-slate-500">
                अपना 10 अंकों का मोबाइल नंबर डालकर पिछली बुकिंग, ओटीपी और लैब रिपोर्ट डाउनलोड करें।
              </p>
            </div>
          )}

          {/* No results */}
          {submittedQuery.trim() !== '' && matchedBookings.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No bookings found for &ldquo;{submittedQuery}&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                कृपया सही 10 अंकों का मोबाइल नंबर (जैसे 9835011223) या बुकिंग आईडी दर्ज करें।
              </p>
            </div>
          )}

          {matchedBookings.length > 0 && (
            <p className="text-xs font-semibold text-slate-500">
              Showing {matchedBookings.length}{' '}
              {matchedBookings.length === 1 ? 'booking' : 'bookings'} ·{' '}
              {matchedBookings.length} बुकिंग मिली
            </p>
          )}

          {matchedBookings.map((booking) => {
            const assignedStaff = staff.find((s) => s.id === booking.assignedStaffId);
            const stepIndex = getStepIndex(booking.status);
            const bookingSms = smsLogs
              .filter((s) => s.bookingId === booking.id && s.recipientType === 'Customer')
              .slice(0, 2);
            const isDataUrlReport = booking.reportUrl?.startsWith('data:');

            return (
              <div
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden"
              >
                {/* Top Summary */}
                <div className="p-4 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-base text-teal-800">
                        {booking.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDisplayDate(booking.date)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      {booking.customerName}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-xs font-semibold ${
                        booking.status === 'Completed'
                          ? 'text-emerald-700'
                          : booking.status === 'Cancelled'
                          ? 'text-red-700'
                          : booking.status === 'Assigned'
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }`}
                    >
                      Status: {booking.status}
                    </span>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {booking.hasQuoteItem
                        ? `${formatINR(booking.totalAmount)} + Quote`
                        : formatINR(booking.totalAmount)}
                    </p>
                  </div>
                </div>

                {/* 4-Digit Service Verification OTP */}
                {booking.status !== 'Cancelled' && (
                  <div className="p-4 bg-teal-50/60 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-teal-900">
                          Service Verification OTP · सेवा सत्यापन ओटीपी
                        </p>
                        <p className="text-[11px] text-teal-800/80 mt-0.5">
                          Share this 4-digit code with our staff upon doorstep arrival
                        </p>
                      </div>
                    </div>
                    <div className="font-mono text-xl font-extrabold tracking-[0.28em] text-teal-900 bg-white border border-teal-200 rounded-xl px-4 py-1.5 tabular-nums">
                      {booking.serviceOtp}
                    </div>
                  </div>
                )}

                {/* Progress Timeline */}
                <div className="p-4">
                  {booking.status === 'Cancelled' ? (
                    <div className="flex items-center gap-2.5 text-red-700 bg-red-50 border border-red-100 rounded-xl p-3 text-sm font-medium">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <span>This booking was cancelled · यह बुकिंग रद्द कर दी गई है।</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {STATUS_STEPS.map((step, idx) => {
                        const completed = idx <= stepIndex;
                        return (
                          <div key={step.key} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed ? 'bg-teal-700' : 'bg-slate-200'
                              }`}
                            />
                            <div className="flex items-center gap-1">
                              {completed && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                              )}
                              <span
                                className={`text-xs font-semibold ${
                                  completed ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {step.labelEn}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">{step.labelHi}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Reports & Service Invoice Actions */}
                <div className="p-4 bg-white flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        {booking.reportUrl
                          ? 'Lab Report / Document Ready · रिपोर्ट तैयार है'
                          : 'Digital Service Invoice · डिजिटल इनवॉइस'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {booking.reportUrl
                          ? booking.reportName || 'Uploaded Report'
                          : booking.status === 'Completed'
                          ? 'Invoice ready to print or download'
                          : 'Report will appear here once uploaded by lab desk'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {booking.reportUrl && (
                      <a
                        href={booking.reportUrl}
                        download={isDataUrlReport ? booking.reportName || `${booking.id}_Report` : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        {isDataUrlReport ? (
                          <Download className="w-3.5 h-3.5" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" />
                        )}
                        <span>Download Report · रिपोर्ट</span>
                      </a>
                    )}

                    {onOpenInvoice && (
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(booking)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5 text-teal-700" />
                        <span>View Invoice · रसीद</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Slot & Address */}
                <div className="p-4 space-y-2 text-sm text-slate-700">
                  <div className="flex flex-wrap items-center gap-2">
                    <Clock className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>{booking.timeSlot}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>{formatDisplayDate(booking.date)}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    <span className="text-slate-600">
                      {booking.address}
                      {booking.pincode ? ` (${booking.pincode})` : ''}
                    </span>
                  </div>
                </div>

                {/* Assigned Staff */}
                {assignedStaff && (
                  <div className="p-4 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-teal-800 font-medium">
                          Assigned {assignedStaff.role} · नियुक्त कर्मी
                        </p>
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {assignedStaff.name}
                        </p>
                      </div>
                    </div>
                    <a
                      href={`tel:+91${assignedStaff.phone}`}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call · कॉल</span>
                    </a>
                  </div>
                )}

                {/* Services & Prescription */}
                <div className="p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-500">
                    Booked Services · बुक की गई सेवाएं
                  </p>
                  <ul className="space-y-1.5">
                    {booking.items.map((item) => (
                      <li
                        key={item.serviceId}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-slate-800">
                          {item.nameEn}
                          {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                          {item.price === 0 && item.priceLabel
                            ? item.priceLabel
                            : formatINR(item.price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {booking.prescriptionImage && (
                    <div className="pt-2 flex items-center gap-2 text-xs text-teal-700 font-medium">
                      <FileImage className="w-4 h-4" />
                      <span>Prescription attached: {booking.prescriptionName || 'Image'}</span>
                    </div>
                  )}
                </div>

                {/* SMS Updates */}
                {bookingSms.length > 0 && (
                  <div className="p-4 bg-slate-50/60 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <MessageSquareText className="w-3.5 h-3.5 text-teal-700" />
                      <span>Latest SMS Updates · एसएमएस अपडेट</span>
                    </div>
                    <div className="space-y-2">
                      {bookingSms.map((sms) => (
                        <div
                          key={sms.id}
                          className="text-xs text-slate-600 leading-relaxed border-b border-slate-200/70 last:border-0 pb-2 last:pb-0"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5">
                            <span className="font-medium text-teal-800">{sms.eventType}</span>
                            <span className="tabular-nums">{formatTimestamp(sms.sentAt)}</span>
                          </div>
                          <p>{sms.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
