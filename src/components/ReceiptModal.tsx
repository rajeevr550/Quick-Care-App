import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileImage,
  MessageCircle,
  MessageSquareText,
  Printer,
  X,
} from 'lucide-react';
import {
  buildWhatsAppBookingMessage,
  buildWhatsAppBookingUrl,
  formatDisplayDate,
  formatINR,
  formatTimestamp,
} from '../lib/whatsapp';
import { BookingRecord } from '../types';

interface ReceiptModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ booking, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!booking) return null;

  const whatsappUrl = buildWhatsAppBookingUrl(booking);
  const totalDisplay = booking.hasQuoteItem
    ? `${formatINR(booking.totalAmount)} + Quote on Call`
    : formatINR(booking.totalAmount);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppBookingMessage(booking));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Printable / Screenshot-Ready Receipt Body */}
        <div id="printable-receipt" className="bg-white">
          {/* Clinical Teal Header */}
          <div className="bg-teal-700 text-white px-5 py-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-teal-100">
                  Digital Booking Receipt · डिजिटल बुकिंग रसीद
                </p>
                <h2 className="text-xl font-bold tracking-tight mt-0.5">QuickCare Services</h2>
                <p className="text-xs text-teal-100 mt-0.5">
                  Sultanganj &amp; Nearby Areas · Helpline: +91 98765 43210
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close receipt"
                className="no-print min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-teal-100 hover:bg-teal-600/60 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 pt-3.5 border-t border-teal-600/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-teal-100">Booking ID · बुकिंग आईडी</p>
                <p className="font-mono text-xl font-bold tracking-wide">{booking.id}</p>
              </div>
              <div className="text-center">
                <p className="text-[11px] text-teal-100">Service OTP · ओटीपी</p>
                <p className="font-mono text-xl font-extrabold tracking-[0.2em]">
                  {booking.serviceOtp}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-teal-100">Status · स्थिति</p>
                <p className="text-sm font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-200" />
                  <span>{booking.status}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Receipt Metadata Grid */}
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm pb-4 border-b border-slate-200">
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Customer / Patient · नाम
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">{booking.customerName}</p>
                {booking.patientName && (
                  <p className="text-xs text-teal-800 font-medium mt-0.5">
                    For: {booking.patientName} ({booking.patientRelation || 'Family'}
                    {booking.patientAge ? `, ${booking.patientAge}y` : ''})
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Mobile · मोबाइल</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  +91 {booking.mobile}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Visit Date · तारीख
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {formatDisplayDate(booking.date)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Time Slot · समय</p>
                <p className="font-semibold text-slate-900 mt-0.5">{booking.timeSlot}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] font-medium text-slate-500">
                  Visit Address · पता
                </p>
                <p className="text-slate-800 mt-0.5 leading-snug">
                  {booking.address}
                  {booking.pincode ? ` (${booking.pincode})` : ''}
                </p>
                {booking.serviceAreaLabel && (
                  <p className="text-xs text-slate-500 mt-0.5">{booking.serviceAreaLabel}</p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Payment · भुगतान</p>
                <p className="font-medium text-slate-800 mt-0.5">{booking.paymentMode}</p>
                {booking.upiTransactionId && (
                  <p className="font-mono text-[11px] text-teal-800 mt-0.5">
                    UTR: {booking.upiTransactionId}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Booked At · समय</p>
                <p className="text-xs font-mono text-slate-700 mt-1 tabular-nums">
                  {formatTimestamp(booking.createdAt)}
                </p>
              </div>
            </div>

            {/* Itemized Services */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2.5">
                Booked Services · बुक की गई सेवाएं
              </p>
              <div className="space-y-2">
                {booking.items.map((item) => (
                  <div
                    key={item.serviceId}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {item.nameEn}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </p>
                      <p className="text-xs text-slate-500">{item.nameHi}</p>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      {item.price === 0 && item.priceLabel
                        ? item.priceLabel
                        : formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {(Boolean(booking.visitFee) ||
                Boolean(booking.expressFee) ||
                Boolean(booking.discountAmount) ||
                Boolean(booking.walletDiscount)) && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5 text-xs">
                  {booking.visitFee !== undefined && booking.visitFee > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Extra Area Visit Fee</span>
                      <span className="font-mono tabular-nums">+{formatINR(booking.visitFee)}</span>
                    </div>
                  )}
                  {booking.expressFee !== undefined && booking.expressFee > 0 && (
                    <div className="flex items-center justify-between text-red-700 font-semibold">
                      <span>⚡ Express 60-Min Priority Visit</span>
                      <span className="font-mono tabular-nums">+{formatINR(booking.expressFee)}</span>
                    </div>
                  )}
                  {booking.discountAmount !== undefined && booking.discountAmount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700 font-medium">
                      <span>Promo Discount ({booking.couponCode})</span>
                      <span className="font-mono tabular-nums">
                        -{formatINR(booking.discountAmount)}
                      </span>
                    </div>
                  )}
                  {booking.walletDiscount !== undefined && booking.walletDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700 font-medium">
                      <span>My Wallet Cashback Applied</span>
                      <span className="font-mono tabular-nums">
                        -{formatINR(booking.walletDiscount)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 pt-3.5 border-t border-dashed border-slate-300 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  Total Payable · कुल देय राशि
                </span>
                <span className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                  {totalDisplay}
                </span>
              </div>
            </div>

            {/* Attached Prescription Thumbnail */}
            {booking.prescriptionImage && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <img
                  src={booking.prescriptionImage}
                  alt="Uploaded prescription"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileImage className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>Doctor Prescription Attached</span>
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {booking.prescriptionName || 'Prescription image'}
                  </p>
                </div>
              </div>
            )}

            {/* Automated SMS Notice */}
            <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-teal-50/70 border border-teal-100 rounded-xl p-3">
              <MessageSquareText className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Automated SMS confirmation logged for <strong className="font-mono">+91 {booking.mobile}</strong>. You will receive instant SMS updates once a Phlebotomist or Technician is assigned.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons (non-printable) */}
        <div className="no-print px-5 pb-5 pt-2 bg-white space-y-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Open WhatsApp Confirmation · व्हाट्सऐप पर भेजें</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Print / Save · प्रिंट</span>
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Copied · कॉपी हुआ</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Copy Text · कॉपी</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
