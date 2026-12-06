import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileImage,
  Gift,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Plus,
  Tag,
  Trash2,
  Truck,
  Upload,
  User,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { getTodayISO } from '../data/seedData';
import { formatINR } from '../lib/whatsapp';
import { ReferralResolutionResult, useQuickCareStore } from '../store/useQuickCareStore';
import {
  BookingServiceLine,
  CustomerGender,
  FAMILY_RELATIONS,
  FamilyRelation,
  FREE_HOME_VISIT_THRESHOLD,
  PaymentMode,
  QUICKCARE_UPI_ID,
  QUICKCARE_UPI_NAME,
  SERVICE_AREAS,
  STANDARD_HOME_VISIT_FEE,
  TIME_SLOTS,
  WALLET_CASHBACK_AMOUNT,
} from '../types';

/** Deterministic clean 21x21 vector QR-style matrix for the UPI payment card */
const UpiQrGraphic: React.FC<{ seed: string }> = ({ seed }) => {
  const cells = useMemo(() => {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const inBox = (tr: number, tc: number) => {
        const dr = r - tr;
        const dc = c - tc;
        if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
        if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
        if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
        return false;
      };
      return inBox(0, 0) ?? inBox(0, size - 7) ?? inBox(size - 7, 0);
    };

    const rects: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const finder = isFinder(r, c);
        if (finder === true) {
          rects.push({ x: c, y: r });
        } else if (finder === null) {
          // Separator quiet border around finders
          const nearFinder =
            (r === 7 && c <= 7) ||
            (c === 7 && r <= 7) ||
            (r === 7 && c >= size - 8) ||
            (c === size - 8 && r <= 7) ||
            (r === size - 8 && c <= 7) ||
            (c === 7 && r >= size - 8);
          if (!nearFinder) {
            const bit = ((hash >>> ((r * 5 + c * 3) % 24)) ^ (r * 17 + c * 31)) & 1;
            if (bit === 1) {
              rects.push({ x: c, y: r });
            }
          }
        }
      }
    }
    return rects;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 25 25"
      className="w-28 h-28 rounded-xl bg-white p-2 border border-slate-200 shrink-0"
      role="img"
      aria-label={`UPI Payment QR for ${QUICKCARE_UPI_ID}`}
    >
      <rect width="25" height="25" fill="#ffffff" />
      <g transform="translate(2, 2)" fill="#0f172a">
        {cells.map((cell, idx) => (
          <rect key={idx} x={cell.x} y={cell.y} width="1" height="1" rx="0.15" />
        ))}
      </g>
    </svg>
  );
};

interface BookingDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: BookingServiceLine[];
  onUpdateQty: (serviceId: string, delta: number) => void;
  onRemoveItem: (serviceId: string) => void;
  prescriptionImage?: string;
  prescriptionName?: string;
  onUploadPrescription: (file: File) => void;
  onClearPrescription: () => void;
  onOpenLogin?: () => void;
  onConfirmBooking: (data: {
    customerName: string;
    mobile: string;
    date: string;
    timeSlot: string;
    address: string;
    pincode: string;
    serviceAreaLabel: string;
    visitFee: number;
    isExpressUrgent: boolean;
    expressFee: number;
    couponCode?: string;
    discountAmount: number;
    walletDiscount: number;
    patientName?: string;
    patientRelation?: string;
    patientAge?: string;
    patientGender?: CustomerGender;
    paymentMode: PaymentMode;
    upiTransactionId?: string;
    referralCode?: string;
    referralType?: 'customer' | 'partner';
    referrerCustomerMobile?: string;
    referrerCustomerName?: string;
    partnerReferralId?: string;
    partnerReferralName?: string;
    partnerCommissionPercent?: number;
  }) => void;
}

export const BookingDrawer: React.FC<BookingDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  prescriptionImage,
  prescriptionName,
  onUploadPrescription,
  onClearPrescription,
  onOpenLogin,
  onConfirmBooking,
}) => {
  const {
    customerProfile,
    getFamilyMembers,
    addFamilyMember,
    getWallet,
    appSettings,
    promoCodes,
    serviceAreas,
    resolveReferralCode,
  } = useQuickCareStore();

  const activeAreas = useMemo(() => {
    const active = serviceAreas.filter((a) => a.active);
    return active.length > 0 ? active : serviceAreas;
  }, [serviceAreas]);

  const activePromos = useMemo(() => promoCodes.filter((p) => p.active), [promoCodes]);

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0].value);
  const [areaId, setAreaId] = useState<string>(() => activeAreas[0]?.id || SERVICE_AREAS[0].id);
  const [pincode, setPincode] = useState(() => activeAreas[0]?.defaultPincode || '813213');
  const [address, setAddress] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash / UPI on Visit');
  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);

  // Express 60-Min Priority Visit (+₹99)
  const [isExpressUrgent, setIsExpressUrgent] = useState(false);

  // Family Member selection & quick inline add
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>('self');
  const [showQuickAddFamily, setShowQuickAddFamily] = useState(false);
  const [newFamName, setNewFamName] = useState('');
  const [newFamAge, setNewFamAge] = useState('');
  const [newFamGender, setNewFamGender] = useState<CustomerGender>('Male');
  const [newFamRelation, setNewFamRelation] = useState<FamilyRelation>('Father');

  // Wallet cashback redemption
  const [useWalletCashback, setUseWalletCashback] = useState(false);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Referral / Doctor / Clinic Code
  const [referralInput, setReferralInput] = useState('');
  const [appliedReferral, setAppliedReferral] = useState<
    Extract<ReferralResolutionResult, { ok: true }> | null
  >(null);
  const [referralError, setReferralError] = useState('');

  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setIsExpressUrgent(false);
      setSelectedFamilyId('self');
      setShowQuickAddFamily(false);
      setUseWalletCashback(false);
      setReferralError('');
      if (customerProfile) {
        setCustomerName(customerProfile.name);
        setMobile(customerProfile.mobile);
        if (customerProfile.address) setAddress(customerProfile.address);
        if (customerProfile.pincode) setPincode(customerProfile.pincode);
        if (customerProfile.serviceAreaId) setAreaId(customerProfile.serviceAreaId);
        if (customerProfile.referredByCode && !appliedReferral) {
          const resolved = resolveReferralCode(
            customerProfile.referredByCode,
            customerProfile.mobile
          );
          if (resolved.ok) {
            setReferralInput(resolved.code);
            setAppliedReferral(resolved);
          }
        }
      }
    }
  }, [isOpen, customerProfile, appliedReferral, resolveReferralCode]);

  const activeMobileForAccount = customerProfile?.mobile || mobile.replace(/\D/g, '');
  const familyMembers = useMemo(
    () => (customerProfile ? getFamilyMembers(customerProfile.mobile) : []),
    [customerProfile, getFamilyMembers]
  );
  const selectedFamilyMember = useMemo(
    () => familyMembers.find((m) => m.id === selectedFamilyId) || null,
    [familyMembers, selectedFamilyId]
  );
  const walletAccount = useMemo(
    () => (activeMobileForAccount.length === 10 ? getWallet(activeMobileForAccount) : { balance: 0, transactions: [] }),
    [activeMobileForAccount, getWallet]
  );

  const selectedArea =
    activeAreas.find((a) => a.id === areaId) ?? activeAreas[0] ?? SERVICE_AREAS[0];

  const subtotalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const freeVisitThreshold = Math.max(
    0,
    Number(appSettings.freeHomeVisitThreshold ?? FREE_HOME_VISIT_THRESHOLD) || 0
  );
  const standardVisitFee = Math.max(
    0,
    Number(appSettings.standardHomeVisitFee ?? STANDARD_HOME_VISIT_FEE) || 0
  );
  const orderCashbackAmt = Math.max(
    0,
    Number(appSettings.orderCashbackAmount ?? WALLET_CASHBACK_AMOUNT) || 0
  );

  const qualifiesForFreeHomeVisit =
    freeVisitThreshold === 0 || subtotalAmount >= freeVisitThreshold;
  const remainingForFreeVisit = Math.max(0, freeVisitThreshold - subtotalAmount);
  const freeVisitProgressPercent =
    freeVisitThreshold > 0
      ? Math.min(100, Math.round((subtotalAmount / freeVisitThreshold) * 100))
      : 100;

  const baseHomeVisitFee =
    cart.length > 0 && subtotalAmount > 0 && !qualifiesForFreeHomeVisit ? standardVisitFee : 0;
  const areaSurcharge = cart.length > 0 ? selectedArea.fee : 0;
  const visitFee = baseHomeVisitFee + areaSurcharge;

  const expressUnitFee = Math.max(0, Number(appSettings.expressVisitFee) || 0);
  const expressFee = cart.length > 0 && isExpressUrgent ? expressUnitFee : 0;

  const activePromoObj = useMemo(
    () => (appliedCoupon ? activePromos.find((p) => p.code === appliedCoupon) || null : null),
    [appliedCoupon, activePromos]
  );

  const discountAmount = useMemo(() => {
    if (!activePromoObj || subtotalAmount < activePromoObj.minSubtotal) return 0;
    if (activePromoObj.type === 'flat') {
      return Math.min(activePromoObj.value, subtotalAmount);
    }
    const raw = Math.round((subtotalAmount * activePromoObj.value) / 100);
    return Math.min(activePromoObj.maxDiscount ?? raw, raw, subtotalAmount);
  }, [activePromoObj, subtotalAmount]);

  const preWalletPayable = Math.max(0, subtotalAmount + visitFee + expressFee - discountAmount);
  const walletDiscount =
    useWalletCashback && walletAccount.balance > 0
      ? Math.min(walletAccount.balance, preWalletPayable)
      : 0;
  const finalPayable = Math.max(0, preWalletPayable - walletDiscount);
  const hasQuoteItem = cart.some((item) => item.price === 0);
  const hasHealthService = cart.some((item) => item.category === 'health');

  if (!isOpen) return null;

  const activeUpiId = appSettings.upiId || QUICKCARE_UPI_ID;
  const activeUpiName = appSettings.upiName || QUICKCARE_UPI_NAME;

  const upiPayUri = `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    activeUpiName
  )}&am=${finalPayable}&cu=INR&tn=${encodeURIComponent('QuickCare Booking')}`;

  const handleApplyCoupon = (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) {
      setCouponMessage({ type: 'error', text: 'Enter a promo code · कूपन कोड दर्ज करें।' });
      return;
    }
    const promo = activePromos.find((p) => p.code.toUpperCase() === code);
    if (!promo) {
      setAppliedCoupon(null);
      const suggested = activePromos[0]?.code;
      setCouponMessage({
        type: 'error',
        text: suggested
          ? `Invalid or inactive code "${code}". Try ${suggested}.`
          : `Invalid or inactive promo code "${code}".`,
      });
      return;
    }
    if (subtotalAmount < promo.minSubtotal) {
      setAppliedCoupon(null);
      setCouponMessage({
        type: 'error',
        text: `${code} requires minimum services worth ${formatINR(promo.minSubtotal)}.`,
      });
      return;
    }
    setCouponInput(code);
    setAppliedCoupon(code);
    setCouponMessage({
      type: 'success',
      text: `${code} applied — ${promo.labelEn}${promo.labelHi ? ` (${promo.labelHi})` : ''}`,
    });
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMessage(null);
  };

  const handleApplyReferral = () => {
    const res = resolveReferralCode(referralInput, activeMobileForAccount);
    if (!res.ok) {
      setAppliedReferral(null);
      setReferralError(res.error);
      return;
    }
    setReferralInput(res.code);
    setAppliedReferral(res);
    setReferralError('');
  };

  const handleRemoveReferral = () => {
    setAppliedReferral(null);
    setReferralInput('');
    setReferralError('');
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(activeUpiId);
      setUpiCopied(true);
      window.setTimeout(() => setUpiCopied(false), 2000);
    } catch {
      setUpiCopied(false);
    }
  };

  const handlePincodeChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    if (clean.length === 6) {
      const matched = activeAreas.find((a) => a.defaultPincode === clean);
      if (matched) {
        setAreaId(matched.id);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Please select at least one service · कृपया कम से कम एक सेवा चुनें।');
      return;
    }
    if (!customerName.trim()) {
      setError('Please enter customer/patient name · कृपया नाम दर्ज करें।');
      return;
    }
    const digits = mobile.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Enter a valid 10-digit mobile number · कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (!date) {
      setError('Please select a booking date · कृपया तारीख चुनें।');
      return;
    }
    if (!address.trim() || address.trim().length < 6) {
      setError(
        'Please enter full address with nearby landmark · कृपया पूरा पता और लैंडमार्क दर्ज करें।'
      );
      return;
    }
    if (paymentMode === 'Advance UPI' && upiTransactionId.trim().length < 6) {
      setError(
        'Please enter your UPI Transaction ID / UTR after payment · कृपया यूपीआई ट्रांज़ैक्शन आईडी (UTR) दर्ज करें।'
      );
      return;
    }

    let validatedReferral = appliedReferral;
    if (appliedReferral) {
      const recheck = resolveReferralCode(appliedReferral.code, digits);
      if (!recheck.ok) {
        setAppliedReferral(null);
        setReferralError(recheck.error);
        setError(recheck.error);
        return;
      }
      validatedReferral = recheck;
    }

    setError('');
    onConfirmBooking({
      customerName: customerName.trim(),
      mobile: digits,
      date,
      timeSlot,
      address: address.trim(),
      pincode: pincode || '813213',
      serviceAreaLabel: selectedArea.labelEn,
      visitFee,
      isExpressUrgent,
      expressFee,
      couponCode: appliedCoupon && discountAmount > 0 ? appliedCoupon : undefined,
      discountAmount,
      walletDiscount,
      patientName: selectedFamilyMember ? selectedFamilyMember.name : undefined,
      patientRelation: selectedFamilyMember ? selectedFamilyMember.relation : undefined,
      patientAge: selectedFamilyMember ? selectedFamilyMember.age : undefined,
      patientGender: selectedFamilyMember ? selectedFamilyMember.gender : undefined,
      paymentMode,
      upiTransactionId:
        paymentMode === 'Advance UPI' ? upiTransactionId.trim() : undefined,
      referralCode: validatedReferral?.code,
      referralType: validatedReferral?.type,
      referrerCustomerMobile:
        validatedReferral?.type === 'customer'
          ? validatedReferral.referrerCustomerMobile
          : undefined,
      referrerCustomerName:
        validatedReferral?.type === 'customer'
          ? validatedReferral.referrerCustomerName
          : undefined,
      partnerReferralId:
        validatedReferral?.type === 'partner'
          ? validatedReferral.partnerReferralId
          : undefined,
      partnerReferralName:
        validatedReferral?.type === 'partner'
          ? validatedReferral.partnerReferralName
          : undefined,
      partnerCommissionPercent:
        validatedReferral?.type === 'partner'
          ? validatedReferral.partnerCommissionPercent
          : undefined,
    });
  };

  const handleQuickAddFamily = () => {
    if (!customerProfile || !newFamName.trim()) return;
    addFamilyMember(customerProfile.mobile, {
      name: newFamName.trim(),
      age: newFamAge.trim(),
      gender: newFamGender,
      relation: newFamRelation,
    });
    setNewFamName('');
    setNewFamAge('');
    setShowQuickAddFamily(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-slate-900/55 backdrop-blur-sm lg:p-4"
      onClick={onClose}
    >
      <div
        className="w-full lg:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl lg:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lg:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Complete Your Booking</h2>
            <p className="text-xs text-slate-500">बुकिंग विवरण भरें · Sultanganj &amp; Nearby</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking drawer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <form
          id="booking-confirm-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-6"
        >
          {/* Selected Services Summary */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Selected Services · चुनी गई सेवाएं ({cart.reduce((s, i) => s + i.quantity, 0)})
              </h3>
              <span className="font-mono text-sm font-bold text-teal-800 tabular-nums">
                {hasQuoteItem ? `${formatINR(subtotalAmount)} + Quote` : formatINR(subtotalAmount)}
              </span>
            </div>

            {cart.length === 0 ? (
              <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-200">
                Your cart is empty. Close this drawer to pick lab tests or home services.
              </p>
            ) : (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/50">
                {cart.map((item) => (
                  <div
                    key={item.serviceId}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.nameEn}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{item.nameHi}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums mr-1">
                        {item.price === 0 && item.priceLabel
                          ? 'Quote'
                          : formatINR(item.price * item.quantity)}
                      </span>
                      {item.price > 0 && (
                        <div className="flex items-center border border-slate-200 rounded-lg bg-white">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.serviceId, -1)}
                            aria-label={`Decrease quantity for ${item.nameEn}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-teal-700 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-mono font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.serviceId, 1)}
                            aria-label={`Increase quantity for ${item.nameEn}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-teal-700 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.serviceId)}
                        aria-label={`Remove ${item.nameEn}`}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Free Home Visit Progress Bar */}
            {cart.length > 0 && freeVisitThreshold > 0 && standardVisitFee > 0 && (
              <div
                className={`rounded-xl border p-3.5 space-y-2 ${
                  qualifiesForFreeHomeVisit
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-teal-200 bg-teal-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <p
                    className={`font-bold flex items-center gap-1.5 ${
                      qualifiesForFreeHomeVisit ? 'text-emerald-900' : 'text-teal-950'
                    }`}
                  >
                    {qualifiesForFreeHomeVisit ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          FREE Home Visit Unlocked! (Saved ₹{standardVisitFee})
                        </span>
                      </>
                    ) : (
                      <>
                        <Truck className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>
                          Add <strong className="font-mono">₹{remainingForFreeVisit}</strong> more
                          for FREE Home Visit
                        </span>
                      </>
                    )}
                  </p>
                  <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums shrink-0">
                    {freeVisitProgressPercent}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-white/90 border border-slate-200/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      qualifiesForFreeHomeVisit ? 'bg-emerald-600' : 'bg-teal-600'
                    }`}
                    style={{ width: `${freeVisitProgressPercent}%` }}
                  />
                </div>

                <p className="text-[11px] text-slate-600">
                  {qualifiesForFreeHomeVisit
                    ? areaSurcharge > 0
                      ? `Standard ₹${standardVisitFee} visit fee waived · Area surcharge (+₹${areaSurcharge}) applies for ${selectedArea.labelEn}.`
                      : `Orders ₹${freeVisitThreshold}+ qualify for FREE doorstep visit in Sultanganj Town.`
                    : `Free home visit on orders ₹${freeVisitThreshold}+ (otherwise ₹${standardVisitFee} visit charge).`}
                </p>
              </div>
            )}

            {/* Prescription Attachment Row */}
            {(hasHealthService || prescriptionImage) && (
              <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/40 p-3.5 flex items-center justify-between gap-3">
                {prescriptionImage ? (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={prescriptionImage}
                        alt="Attached doctor prescription"
                        className="w-12 h-12 rounded-lg object-cover border border-teal-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-teal-900 flex items-center gap-1">
                          <FileImage className="w-3.5 h-3.5 shrink-0" />
                          <span>Prescription Attached · पर्चा संलग्न</span>
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {prescriptionName || 'Prescription photo'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onClearPrescription}
                      className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <label className="flex items-center justify-between gap-3 w-full cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Upload className="w-4 h-4 text-teal-700 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-teal-900">
                          Attach Doctor Prescription (Optional)
                        </p>
                        <p className="text-[11px] text-slate-600">
                          डॉक्टर के पर्चे की फोटो जोड़ें
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-teal-800 whitespace-nowrap shrink-0">
                      Choose Photo
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onUploadPrescription(file);
                      }}
                    />
                  </label>
                )}
              </div>
            )}
          </section>

          {/* Service Area & Pincode Selector */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Service Area &amp; Pincode · सेवा क्षेत्र एवं पिनकोड</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeAreas.map((area) => {
                const active = areaId === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => {
                      setAreaId(area.id);
                      if (area.defaultPincode) setPincode(area.defaultPincode);
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-700 bg-teal-50/80 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {area.labelEn}
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          area.fee === 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {area.fee === 0 ? 'FREE' : `+₹${area.fee}`}
                      </span>
                    </div>
                    {area.labelHi && (
                      <p className="text-xs text-teal-800 font-medium mt-0.5">{area.labelHi}</p>
                    )}
                    {area.detail && (
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">{area.detail}</p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="qc-pincode"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Pincode · पिनकोड
                </label>
                <input
                  id="qc-pincode"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder="813213"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="qc-address"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Address with Landmark · पूरा पता एवं लैंडमार्क *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    id="qc-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Ward No., Mohalla, Near Landmark"
                    className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Promo / Coupon Code */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Promo / Coupon Code · कूपन कोड</span>
              </h3>
              {!appliedCoupon && activePromos.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleApplyCoupon(activePromos[0].code)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer"
                >
                  Tap to apply {activePromos[0].code} ({activePromos[0].labelEn})
                </button>
              )}
            </div>

            {appliedCoupon && discountAmount > 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-800">
                    Code <span className="font-mono">{appliedCoupon}</span> applied · Saved{' '}
                    <span className="font-mono">{formatINR(discountAmount)}</span>
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    {activePromoObj?.labelHi || activePromoObj?.labelEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-slate-700 hover:bg-white border border-emerald-200 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    setCouponMessage(null);
                  }}
                  placeholder="Enter code (e.g. FIRST50, HEALTH100)"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => handleApplyCoupon()}
                  className="min-h-[44px] px-4 rounded-xl border border-teal-700 text-teal-800 hover:bg-teal-50 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply · लागू करें
                </button>
              </div>
            )}

            {couponMessage && couponMessage.type === 'error' && (
              <p className="text-xs font-medium text-red-700">{couponMessage.text}</p>
            )}

            {/* Referral / Clinic / Doctor Code */}
            <div className="pt-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Referral / Doctor Code (Optional) · रेफरल / क्लिनिक कोड</span>
                </h4>
              </div>

              {appliedReferral ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-900">
                      Code <span className="font-mono">{appliedReferral.code}</span> applied
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      {appliedReferral.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveReferral}
                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-slate-700 hover:bg-white border border-emerald-200 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={referralInput}
                    onChange={(e) => {
                      setReferralInput(e.target.value.toUpperCase());
                      setReferralError('');
                    }}
                    placeholder="Friend code (e.g. SURE1223) or Clinic code"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={handleApplyReferral}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-slate-800 hover:border-teal-700 hover:text-teal-800 hover:bg-teal-50 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}

              {referralError && (
                <p className="text-xs font-medium text-red-700">{referralError}</p>
              )}
            </div>

            {/* My Wallet Cashback Redemption */}
            {walletAccount.balance > 0 && (
              <label
                className={`mt-2 flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  useWalletCashback
                    ? 'border-emerald-500 bg-emerald-50/75 ring-1 ring-emerald-500'
                    : 'border-teal-200 bg-teal-50/40 hover:bg-teal-50/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={useWalletCashback}
                    onChange={(e) => setUseWalletCashback(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-teal-700 cursor-pointer"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-teal-700 shrink-0" />
                      <span>
                        Apply My Wallet Cashback ({formatINR(walletAccount.balance)} available)
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      मेरा वॉलेट कैशबैक लागू करें · Save up to{' '}
                      <strong className="font-mono text-emerald-700">
                        {formatINR(Math.min(walletAccount.balance, preWalletPayable))}
                      </strong>{' '}
                      on this order
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-800 whitespace-nowrap tabular-nums">
                  -{formatINR(Math.min(walletAccount.balance, preWalletPayable))}
                </span>
              </label>
            )}
          </section>

          {/* Patient / Customer Details & Schedule */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Customer / Patient Details · मरीज़ / ग्राहक जानकारी
              </h3>
              {customerProfile ? (
                <span className="text-xs font-medium text-teal-700">
                  Auto-filled from your account · स्वतः भरा गया
                </span>
              ) : (
                onOpenLogin && (
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer"
                  >
                    Login to auto-fill · लॉगिन करें
                  </button>
                )
              )}
            </div>

            {/* Family Member Selector (for logged-in customers) */}
            {customerProfile && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-teal-700" />
                    <span>Booking For · किसके लिए बुकिंग है?</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickAddFamily((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{showQuickAddFamily ? 'Close' : '+ Add Member'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFamilyId('self')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      selectedFamilyId === 'self'
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                    }`}
                  >
                    Self ({customerProfile.name?.trim() ? customerProfile.name.trim().split(' ')[0] : 'Me'})
                  </button>
                  {familyMembers.map((member) => {
                    const active = selectedFamilyId === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setSelectedFamilyId(member.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                        }`}
                      >
                        {member.name} · {member.relation}
                        {member.age ? ` (${member.age}y)` : ''}
                      </button>
                    );
                  })}
                </div>

                {showQuickAddFamily && (
                  <div className="pt-2 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={newFamName}
                      onChange={(e) => setNewFamName(e.target.value)}
                      placeholder="Member Name"
                      className="col-span-2 min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={newFamAge}
                      onChange={(e) => setNewFamAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                      placeholder="Age"
                      className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                    <select
                      value={newFamGender}
                      onChange={(e) => setNewFamGender(e.target.value as CustomerGender)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    <select
                      value={newFamRelation}
                      onChange={(e) => setNewFamRelation(e.target.value as FamilyRelation)}
                      className="col-span-2 min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {FAMILY_RELATIONS.map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleQuickAddFamily}
                      disabled={!newFamName.trim()}
                      className="col-span-2 min-h-[38px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Family Member
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="qc-customer-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Customer / Patient Name · नाम *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="qc-customer-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="qc-mobile"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  10-Digit Mobile Number · मोबाइल नंबर *
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-mono font-medium text-slate-500 select-none">
                    +91
                  </span>
                  <input
                    id="qc-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full min-h-[46px] pl-12 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Date Picker */}
            <div>
              <label
                htmlFor="qc-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Preferred Visit Date · विजिट की तारीख *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="qc-date"
                  type="date"
                  required
                  min={getTodayISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>

            {/* Time Slot Selector */}
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                <Clock className="w-3.5 h-3.5 text-teal-700" />
                <span>Select Time Slot · समय स्लॉट चुनें *</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TIME_SLOTS.map((slot) => {
                  const selected = timeSlot === slot.value;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setTimeSlot(slot.value)}
                      className={`text-left min-h-[52px] px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'border-teal-700 bg-teal-50/80 text-teal-950 ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{slot.labelEn}</span>
                        {slot.isFasting && (
                          <span className="text-[11px] font-semibold text-teal-700">Fasting</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{slot.labelHi}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Express 60-Minute Priority Visit Checkbox */}
            <label
              className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                isExpressUrgent
                  ? 'border-red-500 bg-red-50/80 ring-1 ring-red-500'
                  : 'border-slate-200 bg-white hover:border-red-300 hover:bg-red-50/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isExpressUrgent}
                  onChange={(e) => setIsExpressUrgent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-red-600 cursor-pointer"
                />
                <div>
                  <p className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                    <Zap className="w-4 h-4 text-red-600 shrink-0" />
                    <span>Express 60-Min Priority Visit (+₹{expressUnitFee})</span>
                    {isExpressUrgent && (
                      <span className="text-[10px] font-extrabold tracking-wide uppercase px-2 py-0.5 rounded bg-red-600 text-white">
                        URGENT
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    60 मिनट के अंदर प्राथमिकता विजिट — Highlights your order as URGENT for immediate dispatch.
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-red-700 whitespace-nowrap tabular-nums">
                +₹{expressUnitFee}
              </span>
            </label>

            {/* Payment Mode & Dynamic Advance UPI Section */}
            <div className="space-y-3">
              <span className="block text-xs font-semibold text-slate-700">
                Payment Mode · भुगतान का तरीका *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      value: 'Cash / UPI on Visit' as PaymentMode,
                      titleEn: 'Cash / UPI on Visit',
                      titleHi: 'विजिट पर कैश / यूपीआई',
                      Icon: Wallet,
                    },
                    {
                      value: 'Advance UPI' as PaymentMode,
                      titleEn: 'Advance UPI',
                      titleHi: 'एडवांस यूपीआई (QR / UPI ID)',
                      Icon: CreditCard,
                    },
                  ] as const
                ).map(({ value, titleEn, titleHi, Icon }) => {
                  const selected = paymentMode === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentMode(value)}
                      className={`flex items-center gap-3 min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-teal-700 bg-teal-50/80 text-teal-950 ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-semibold leading-tight">{titleEn}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{titleHi}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Advance UPI Payment Panel */}
              {paymentMode === 'Advance UPI' && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    {appSettings.upiQrImage ? (
                      <img
                        src={appSettings.upiQrImage}
                        alt={`UPI QR for ${activeUpiId}`}
                        className="w-[116px] h-[116px] rounded-xl border border-slate-200 bg-white object-contain p-1 shrink-0"
                      />
                    ) : (
                      <UpiQrGraphic seed={`${activeUpiId}-${finalPayable}`} />
                    )}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div>
                        <p className="text-xs font-semibold text-teal-800">
                          Scan &amp; Pay via PhonePe / GPay / Paytm · स्कैन कर भुगतान करें
                        </p>
                        <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                          Pay {formatINR(finalPayable)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                          {activeUpiId}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-teal-800 hover:bg-teal-50 cursor-pointer"
                        >
                          {upiCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy UPI ID</span>
                            </>
                          )}
                        </button>
                        <a
                          href={upiPayUri}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                        >
                          <span>Open UPI App</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="qc-upi-utr"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      UPI Transaction ID / 12-Digit UTR Number · ट्रांज़ैक्शन आईडी *
                    </label>
                    <input
                      id="qc-upi-utr"
                      type="text"
                      required={paymentMode === 'Advance UPI'}
                      value={upiTransactionId}
                      onChange={(e) => setUpiTransactionId(e.target.value)}
                      placeholder="e.g. 433819204512"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-teal-300 bg-white font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Live Bill Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Services Subtotal · सेवाओं का शुल्क</span>
                <span className="font-mono tabular-nums">{formatINR(subtotalAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  Home Visit Charge{' '}
                  {freeVisitThreshold > 0 ? `(Free above ₹${freeVisitThreshold})` : ''}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    baseHomeVisitFee === 0 ? 'text-emerald-700 font-semibold' : ''
                  }`}
                >
                  {baseHomeVisitFee === 0 ? 'FREE' : `+${formatINR(baseHomeVisitFee)}`}
                </span>
              </div>
              {areaSurcharge > 0 && (
                <div className="flex items-center justify-between text-amber-800">
                  <span>Area Surcharge ({selectedArea.labelEn})</span>
                  <span className="font-mono tabular-nums">+{formatINR(areaSurcharge)}</span>
                </div>
              )}
              {expressFee > 0 && (
                <div className="flex items-center justify-between text-red-700 font-semibold">
                  <span>⚡ Express 60-Min Priority Visit</span>
                  <span className="font-mono tabular-nums">+{formatINR(expressFee)}</span>
                </div>
              )}
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-medium">
                  <span>Promo Discount ({appliedCoupon})</span>
                  <span className="font-mono tabular-nums">-{formatINR(discountAmount)}</span>
                </div>
              )}
              {walletDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-medium">
                  <span>My Wallet Cashback Applied</span>
                  <span className="font-mono tabular-nums">-{formatINR(walletDiscount)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-bold text-slate-900">
                <span>Total Payable · कुल देय राशि</span>
                <span className="font-mono text-base text-teal-800 tabular-nums">
                  {hasQuoteItem ? `${formatINR(finalPayable)} + Quote` : formatINR(finalPayable)}
                </span>
              </div>
              <p className="text-[11px] text-teal-800 pt-1">
                You will earn <strong>+₹{orderCashbackAmt}</strong> cashback in My Wallet once this booking is completed
                {appliedReferral?.type === 'customer'
                  ? ` + ₹${appliedReferral.rewardAmount} Referral Bonus!`
                  : '.'}
              </p>
            </div>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}
        </form>

        {/* Pinned Footer CTA */}
        <div className="p-4 border-t border-slate-200 bg-white shrink-0 space-y-2">
          <button
            type="submit"
            form="booking-confirm-form"
            disabled={cart.length === 0}
            className="w-full min-h-[50px] px-5 rounded-xl bg-teal-700 text-white text-sm sm:text-base font-bold hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            <span>
              Confirm ({formatINR(finalPayable)}) &amp; Book on WhatsApp
            </span>
          </button>
          <p className="text-[11px] text-center text-slate-500">
            Instant Booking ID + 4-Digit Service OTP + Digital Receipt + Automated SMS
          </p>
        </div>
      </div>
    </div>
  );
};
