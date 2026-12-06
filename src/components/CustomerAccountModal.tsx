import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Gift,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatDisplayDate, formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  BookingRecord,
  CustomerGender,
  FAMILY_RELATIONS,
  FamilyRelation,
  REFERRAL_CASHBACK_AMOUNT,
  QUICKCARE_WHATSAPP_NUMBER,
  SERVICE_AREAS,
  WALLET_CASHBACK_AMOUNT,
  generateCustomerReferralCode,
  isValidSixDigitPin,
} from '../types';
import { BrandLogoMark } from './BrandLogo';

interface CustomerAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInvoice: (booking: BookingRecord) => void;
  onStartNewBooking?: () => void;
  onBookAgain?: (booking: BookingRecord) => void;
}

const STATUS_STEPS = [
  { key: 'Pending', labelEn: 'Pending', labelHi: 'दर्ज' },
  { key: 'Assigned', labelEn: 'Assigned', labelHi: 'स्टाफ अलॉट' },
  { key: 'Completed', labelEn: 'Completed', labelHi: 'पूर्ण' },
] as const;

function getStepIndex(status: BookingRecord['status']): number {
  if (status === 'Pending') return 0;
  if (status === 'Assigned') return 1;
  if (status === 'Completed') return 2;
  return -1;
}

export const CustomerAccountModal: React.FC<CustomerAccountModalProps> = ({
  isOpen,
  onClose,
  onOpenInvoice,
  onStartNewBooking,
  onBookAgain,
}) => {
  const {
    bookings,
    staff,
    customerProfile,
    appSettings,
    loginCustomerWithPin,
    signupCustomerWithPin,
    updateCustomerProfile,
    logoutCustomer,
    getFamilyMembers,
    addFamilyMember,
    deleteFamilyMember,
    getWallet,
    submitBookingRating,
    pushToast,
  } = useQuickCareStore();

  const [referralCopied, setReferralCopied] = useState(false);

  // Separate Login & Signup state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [mobileInput, setMobileInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [signupReferralCode, setSignupReferralCode] = useState('');
  const [showForgotPinHelp, setShowForgotPinHelp] = useState(false);
  const [authError, setAuthError] = useState('');

  // Dashboard state
  const [dashTab, setDashTab] = useState<'all' | 'active' | 'completed' | 'family' | 'wallet'>('all');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPincode, setEditPincode] = useState('813213');
  const [editAreaId, setEditAreaId] = useState<string>(SERVICE_AREAS[0].id);

  // Add family member form state
  const [famName, setFamName] = useState('');
  const [famAge, setFamAge] = useState('');
  const [famGender, setFamGender] = useState<CustomerGender>('Male');
  const [famRelation, setFamRelation] = useState<FamilyRelation>('Father');

  // Per-booking rating draft state
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { stars: number; review: string }>
  >({});

  const myBookings = useMemo(() => {
    if (!customerProfile) return [];
    const clean = customerProfile.mobile.replace(/\D/g, '');
    return bookings.filter((b) => b.mobile.replace(/\D/g, '') === clean);
  }, [bookings, customerProfile]);

  const familyMembers = useMemo(
    () => (customerProfile ? getFamilyMembers(customerProfile.mobile) : []),
    [customerProfile, getFamilyMembers]
  );

  const walletAccount = useMemo(
    () =>
      customerProfile
        ? getWallet(customerProfile.mobile)
        : { balance: 0, transactions: [] },
    [customerProfile, getWallet]
  );

  const filteredBookings = useMemo(() => {
    if (dashTab === 'active') {
      return myBookings.filter((b) => b.status === 'Pending' || b.status === 'Assigned');
    }
    if (dashTab === 'completed') {
      return myBookings.filter((b) => b.status === 'Completed' || Boolean(b.reportUrl));
    }
    return myBookings;
  }, [myBookings, dashTab]);

  const stats = useMemo(() => {
    const active = myBookings.filter(
      (b) => b.status === 'Pending' || b.status === 'Assigned'
    ).length;
    const completed = myBookings.filter((b) => b.status === 'Completed').length;
    const reports = myBookings.filter((b) => Boolean(b.reportUrl)).length;
    return { active, completed, reports };
  }, [myBookings]);

  const myReferralCode = useMemo(() => {
    if (!customerProfile) return '';
    return (
      customerProfile.referralCode ||
      generateCustomerReferralCode(customerProfile.name || 'USER', customerProfile.mobile)
    );
  }, [customerProfile]);

  const referralStats = useMemo(() => {
    if (!customerProfile) return { total: 0, rewarded: 0 };
    const clean = customerProfile.mobile.replace(/\D/g, '').slice(0, 10);
    const matching = bookings.filter(
      (b) =>
        b.referralType === 'customer' &&
        b.referrerCustomerMobile?.replace(/\D/g, '').slice(0, 10) === clean &&
        b.status !== 'Cancelled'
    );
    return {
      total: matching.length,
      rewarded: matching.filter((b) => Boolean(b.referralRewardCredited)).length,
    };
  }, [bookings, customerProfile]);

  const referralBonusAmount = Math.max(
    0,
    Number(appSettings.referralCashbackAmount ?? REFERRAL_CASHBACK_AMOUNT) || 50
  );
  const orderCashbackAmount = Math.max(
    0,
    Number(appSettings.orderCashbackAmount ?? WALLET_CASHBACK_AMOUNT) || 0
  );

  const referralWhatsAppUrl = useMemo(() => {
    if (!myReferralCode) return '#';
    const message = [
      `Namaste! QuickCare Services Sultanganj se ghar baithe Lab Tests, Electrician, Plumber, AC Repair & Home Services book karein.`,
      ``,
      `Mera Referral Code use karein: *${myReferralCode}*`,
      `Aapki pehli booking complete hone par hum dono ko *₹${referralBonusAmount} Wallet Cashback* milega!`,
      ``,
      `Aaj hi QuickCare par book karein!`,
    ].join('\n');
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [myReferralCode, referralBonusAmount]);

  const handleCopyReferralCode = async () => {
    if (!myReferralCode) return;
    try {
      await navigator.clipboard.writeText(myReferralCode);
      setReferralCopied(true);
      pushToast('Referral Code Copied', `Share ${myReferralCode} with friends & family`, 'teal');
      window.setTimeout(() => setReferralCopied(false), 2000);
    } catch {
      pushToast('Referral Code', `Your code is ${myReferralCode}`, 'teal');
    }
  };

  if (!isOpen) return null;

  const switchAuthMode = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setAuthError('');
    setShowForgotPinHelp(false);
  };

  const adminWaDigits = (() => {
    const raw = (appSettings.adminWhatsappNumber || QUICKCARE_WHATSAPP_NUMBER).replace(/\D/g, '');
    return raw.length === 10 ? `91${raw}` : raw || QUICKCARE_WHATSAPP_NUMBER;
  })();

  const forgotPinWhatsAppUrl = `https://wa.me/${adminWaDigits}?text=${encodeURIComponent(
    `Namaste QuickCare Support, I forgot my 6-digit Customer PIN.${
      mobileInput.length === 10 ? ` My registered mobile number is +91 ${mobileInput}.` : ''
    } Please help reset my PIN.`
  )}`;

  const handlePinAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const digits = mobileInput.replace(/\D/g, '').slice(0, 10);
    const cleanPin = pinInput.replace(/\D/g, '').slice(0, 6);
    if (digits.length !== 10) {
      setAuthError('Enter a valid 10-digit mobile number · कृपया 10 अंकों का मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (!isValidSixDigitPin(cleanPin)) {
      setAuthError(
        authMode === 'login'
          ? 'Enter a valid 6-digit numeric PIN · 6 अंकों का पिन दर्ज करें।'
          : 'Create a valid 6-digit numeric PIN · 6 अंकों का पिन बनाएं।'
      );
      return;
    }
    const res =
      authMode === 'login'
        ? loginCustomerWithPin(digits, cleanPin)
        : signupCustomerWithPin(digits, cleanPin, signupReferralCode);
    if (!res.ok) {
      setAuthError(res.error || (authMode === 'login' ? 'Could not sign in.' : 'Could not sign up.'));
      return;
    }
    setPinInput('');
    setSignupReferralCode('');
    setAuthError('');
    setShowForgotPinHelp(false);
  };

  const openProfileEditor = () => {
    if (!customerProfile) return;
    setEditName(customerProfile.name);
    setEditAddress(customerProfile.address);
    setEditPincode(customerProfile.pincode || '813213');
    setEditAreaId(customerProfile.serviceAreaId || SERVICE_AREAS[0].id);
    setIsEditingProfile(true);
  };

  const saveProfileEdits = (e: React.FormEvent) => {
    e.preventDefault();
    updateCustomerProfile({
      name: editName.trim(),
      address: editAddress.trim(),
      pincode: editPincode.replace(/\D/g, '').slice(0, 6) || '813213',
      serviceAreaId: editAreaId,
    });
    setIsEditingProfile(false);
    pushToast('Profile Saved · प्रोफ़ाइल अपडेट हुई', 'Address & details will auto-fill at checkout', 'teal');
  };

  const handleAddFamilyMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerProfile || !famName.trim()) return;
    addFamilyMember(customerProfile.mobile, {
      name: famName.trim(),
      age: famAge.trim(),
      gender: famGender,
      relation: famRelation,
    });
    setFamName('');
    setFamAge('');
    setFamGender('Male');
    setFamRelation('Father');
  };

  const handleRatingSubmit = (bookingId: string) => {
    const draft = ratingDrafts[bookingId];
    const stars = draft?.stars || 5;
    const review = draft?.review || '';
    submitBookingRating(bookingId, stars, review);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          customerProfile ? 'sm:max-w-2xl' : 'sm:max-w-md'
        } max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f766e] leading-tight truncate">
                {customerProfile
                  ? 'QuickCare Dashboard · मेरा अकाउंट'
                  : authMode === 'login'
                  ? 'Customer Login · ग्राहक लॉगिन'
                  : 'Customer Signup · नया खाता बनाएं'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {customerProfile
                  ? `Signed in as +91 ${customerProfile.mobile}`
                  : authMode === 'login'
                  ? 'Sign in with your 10-digit mobile & 6-digit PIN'
                  : 'Create a new account with Mobile & 6-digit PIN'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {customerProfile && (
              <button
                type="button"
                onClick={() => {
                  logoutCustomer();
                  setIsEditingProfile(false);
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* BODY: LOGGED OUT -> SEPARATE LOGIN & SIGNUP TABS */}
        {!customerProfile ? (
          <div className="p-5 overflow-y-auto space-y-4">
            <div
              role="tablist"
              aria-label="Customer login or signup"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => switchAuthMode('login')}
                className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => switchAuthMode('signup')}
                className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Signup
              </button>
            </div>

            <form onSubmit={handlePinAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-mobile"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  10-Digit Mobile Number · मोबाइल नंबर *
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-mono font-medium text-slate-500">
                    +91
                  </span>
                  <input
                    id="login-mobile"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={mobileInput}
                    onChange={(e) => {
                      setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setAuthError('');
                    }}
                    placeholder="9835011223"
                    className="w-full min-h-[46px] pl-12 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-pin"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {authMode === 'login'
                      ? '6-Digit PIN · 6 अंकों का पिन *'
                      : 'Create 6-Digit PIN · 6 अंकों का पिन बनाएं *'}
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setShowForgotPinHelp((prev) => !prev)}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                    >
                      Forgot PIN?
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    id="login-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setAuthError('');
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 font-mono text-base tracking-[0.35em] text-slate-900 tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              {authMode === 'login' && showForgotPinHelp && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2 text-xs text-amber-950">
                  <p className="font-semibold">Need help resetting your 6-digit PIN?</p>
                  <p className="text-amber-800 leading-relaxed">
                    Message QuickCare Support on WhatsApp to verify your mobile number and reset your PIN.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={forgotPinWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Support</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowForgotPinHelp(false)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'signup' && (
                <div>
                  <label
                    htmlFor="signup-referral"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Referral Code (Optional) · रेफरल कोड (वैकल्पिक)
                  </label>
                  <div className="relative flex items-center">
                    <Gift className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      id="signup-referral"
                      type="text"
                      maxLength={24}
                      value={signupReferralCode}
                      onChange={(e) => {
                        setSignupReferralCode(
                          e.target.value.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 24)
                        );
                        setAuthError('');
                      }}
                      placeholder="e.g. RAHU1223 or DOC10"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm uppercase tracking-wider text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                </div>
              )}

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {authMode === 'login' ? 'Login' : 'Create Account / Signup'}
              </button>
            </form>
          </div>
        ) : (
          /* BODY: LOGGED IN -> MY DASHBOARD VIEW */
          <div className="p-5 overflow-y-auto flex-1 space-y-5">
            {/* Profile Card with Editable Address */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              {!isEditingProfile ? (
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-base font-bold text-slate-900">
                      {customerProfile.name?.trim() || 'QuickCare Customer'}
                    </p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums">
                      +91 {customerProfile.mobile} · Pincode {customerProfile.pincode || '813213'}
                    </p>
                    <p className="text-xs text-slate-600 flex items-start gap-1.5 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                      <span>
                        {customerProfile.address
                          ? customerProfile.address
                          : 'No saved address yet — add one here or at checkout'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openProfileEditor}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap self-start cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-teal-700" />
                    <span>Edit Profile</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={saveProfileEdits} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pincode
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={editPincode}
                        onChange={(e) =>
                          setEditPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Saved Full Address &amp; Landmark
                      </label>
                      <input
                        type="text"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="House/Ward No., Mohalla, Near Landmark, Sultanganj"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Default Service Area
                      </label>
                      <select
                        value={editAreaId}
                        onChange={(e) => setEditAreaId(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      >
                        {SERVICE_AREAS.map((area) => (
                          <option key={area.id} value={area.id}>
                            {area.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Profile</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Compact 4-Metric Strip including My Wallet */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200 text-center">
                <button
                  type="button"
                  onClick={() => setDashTab('wallet')}
                  className="rounded-xl bg-teal-50/80 border border-teal-200 py-2 px-2 hover:bg-teal-100/70 transition-colors cursor-pointer"
                >
                  <p className="font-mono text-lg font-extrabold text-teal-800 tabular-nums flex items-center justify-center gap-1">
                    <Wallet className="w-4 h-4 text-teal-700" />
                    <span>{formatINR(walletAccount.balance)}</span>
                  </p>
                  <p className="text-[11px] font-semibold text-teal-900">My Wallet · कैशबैक</p>
                </button>
                <div className="py-2">
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {stats.active}
                  </p>
                  <p className="text-[11px] text-slate-500">Active · सक्रिय</p>
                </div>
                <div className="py-2">
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {stats.completed}
                  </p>
                  <p className="text-[11px] text-slate-500">Completed · पूर्ण</p>
                </div>
                <div className="py-2">
                  <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                    {familyMembers.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Family · परिवार</p>
                </div>
              </div>
            </div>

            {/* Refer & Earn Cashback Card */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Refer &amp; Earn ₹{referralBonusAmount} · रेफर करें और कमाएं
                    </span>
                  </p>
                  <p className="text-xs text-emerald-900/85 leading-relaxed">
                    Share your code with friends. When their first booking is completed, both of you receive{' '}
                    <strong className="font-mono">₹{referralBonusAmount}</strong> Wallet Cashback.
                  </p>
                  {referralStats.total > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-800">
                      {referralStats.total} Referred {referralStats.total === 1 ? 'Friend' : 'Friends'} ·{' '}
                      {referralStats.rewarded} Rewarded ({formatINR(referralStats.rewarded * referralBonusAmount)})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyReferralCode}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-950 text-xs font-bold cursor-pointer"
                  >
                    <span className="font-mono tracking-wider text-sm">{myReferralCode}</span>
                    {referralCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-emerald-700" />
                    )}
                  </button>
                  <a
                    href={referralWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Share on WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Filter & Account Section Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 overflow-x-auto">
              {(
                [
                  { id: 'all', label: `All (${myBookings.length})` },
                  { id: 'active', label: `Active (${stats.active})` },
                  { id: 'completed', label: `Completed & Rate (${stats.completed})` },
                  { id: 'family', label: `Family Profiles (${familyMembers.length})` },
                  { id: 'wallet', label: `My Wallet (${formatINR(walletAccount.balance)})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDashTab(t.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dashTab === t.id
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB: FAMILY MEMBER PROFILES */}
            {dashTab === 'family' ? (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddFamilyMemberSubmit}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-teal-700" />
                      <span>Add Family Member · परिवार के सदस्य जोड़ें</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Save family members once and select them in 1 tap during checkout.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Member Full Name · नाम *
                      </label>
                      <input
                        type="text"
                        required
                        value={famName}
                        onChange={(e) => setFamName(e.target.value)}
                        placeholder="e.g. Ramesh Prasad Yadav"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Relation · संबंध *
                      </label>
                      <select
                        value={famRelation}
                        onChange={(e) => setFamRelation(e.target.value as FamilyRelation)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                      >
                        {FAMILY_RELATIONS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Age (Years) · आयु
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        value={famAge}
                        onChange={(e) => setFamAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                        placeholder="e.g. 68"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Gender · लिंग
                      </label>
                      <select
                        value={famGender}
                        onChange={(e) => setFamGender(e.target.value as CustomerGender)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                      >
                        <option value="Male">Male · पुरुष</option>
                        <option value="Female">Female · महिला</option>
                        <option value="Other">Other · अन्य</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Save Family Member · सेव करें</span>
                  </button>
                </form>

                {familyMembers.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                    No family members saved yet. Add parents, spouse, or children above for faster lab &amp; home bookings.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {familyMembers.map((member) => (
                      <div
                        key={member.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                          <p className="text-xs text-teal-800 font-semibold mt-0.5">
                            {member.relation}
                            {member.age ? ` · ${member.age} yrs` : ''}
                            {member.gender ? ` · ${member.gender}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteFamilyMember(customerProfile.mobile, member.id)}
                          aria-label={`Remove ${member.name}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : dashTab === 'wallet' ? (
              /* TAB: MY WALLET CASHBACK */
              <div className="space-y-4">
                <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-teal-800 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4" />
                      <span>QuickCare My Wallet Balance · मेरा वॉलेट</span>
                    </p>
                    <p className="font-mono text-3xl font-extrabold text-teal-950 tabular-nums mt-1">
                      {formatINR(walletAccount.balance)}
                    </p>
                    <p className="text-xs text-teal-800 mt-1">
                      Earn <strong>+₹{orderCashbackAmount}</strong> instant cashback after every completed booking, plus{' '}
                      <strong>+₹{referralBonusAmount}</strong> for every friend referred!
                    </p>
                  </div>
                  {onStartNewBooking && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartNewBooking();
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer self-start sm:self-center"
                    >
                      Use Wallet on Next Order
                    </button>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <h3 className="text-xs font-bold text-slate-800">
                      Cashback &amp; Redemption History · लेन-देन विवरण
                    </h3>
                  </div>
                  {walletAccount.transactions.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500 text-center">
                      No cashback transactions yet. Complete your first booking to earn ₹{orderCashbackAmount}.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {walletAccount.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{tx.note}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Booking <span className="font-mono">{tx.bookingId}</span> ·{' '}
                              {formatTimestamp(tx.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums whitespace-nowrap ${
                              tx.type === 'credit' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {tx.type === 'credit' ? '+' : '-'}
                            {formatINR(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-7 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  No bookings found in this view · कोई बुकिंग नहीं मिली
                </p>
                <p className="text-xs text-slate-500">
                  Your saved name, phone, and address will auto-fill when you book a lab test or home service.
                </p>
                {onStartNewBooking && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartNewBooking();
                    }}
                    className="inline-flex items-center justify-center min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Browse Services · सेवाएं चुनें
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBookings.map((booking) => {
                  const assignedStaff = staff.find((s) => s.id === booking.assignedStaffId);
                  const stepIdx = getStepIndex(booking.status);
                  const isDataUrlReport = booking.reportUrl?.startsWith('data:');

                  return (
                    <article
                      key={booking.id}
                      className={`rounded-2xl border bg-white divide-y divide-slate-100 overflow-hidden ${
                        booking.isExpressUrgent ? 'border-red-300' : 'border-slate-200'
                      }`}
                    >
                      <div
                        className={`p-4 flex flex-wrap items-center justify-between gap-2 ${
                          booking.isExpressUrgent ? 'bg-red-50/70' : 'bg-slate-50/70'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold text-sm text-teal-800">
                              {booking.id}
                            </span>
                            {booking.isExpressUrgent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wide">
                                <Zap className="w-3 h-3" />
                                <span>Express 60-Min</span>
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatDisplayDate(booking.date)}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-teal-700" />
                            <span>{booking.timeSlot}</span>
                          </p>
                          {booking.patientName && (
                            <p className="text-xs font-semibold text-teal-900 mt-0.5">
                              For: {booking.patientName} ({booking.patientRelation || 'Family'}
                              {booking.patientAge ? `, ${booking.patientAge}y` : ''})
                            </p>
                          )}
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
                            {booking.status}
                          </span>
                          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatINR(booking.totalAmount)}
                          </p>
                          {booking.cashbackCredited && (
                            <p className="text-[11px] font-semibold text-emerald-700">
                              +₹{orderCashbackAmount} Cashback Credited
                            </p>
                          )}
                          {booking.referralRewardCredited && (
                            <p className="text-[11px] font-semibold text-teal-700">
                              +₹{referralBonusAmount} Referral Bonus
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 4-Digit Service OTP */}
                      {booking.status !== 'Cancelled' && (
                        <div className="px-4 py-3 bg-teal-50/60 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs">
                            <KeyRound className="w-4 h-4 text-teal-700 shrink-0" />
                            <span className="font-semibold text-teal-900">
                              Service Verification OTP · सेवा ओटीपी
                            </span>
                          </div>
                          <span className="font-mono text-lg font-extrabold tracking-[0.25em] text-teal-900 bg-white border border-teal-200 rounded-lg px-3 py-0.5 tabular-nums">
                            {booking.serviceOtp}
                          </span>
                        </div>
                      )}

                      {/* Status Steps */}
                      <div className="p-4">
                        {booking.status === 'Cancelled' ? (
                          <div className="flex items-center gap-2 text-xs font-semibold text-red-700">
                            <XCircle className="w-4 h-4" />
                            <span>Booking Cancelled · रद्द</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-2">
                            {STATUS_STEPS.map((st, idx) => {
                              const done = idx <= stepIdx;
                              return (
                                <div key={st.key} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-teal-700' : 'bg-slate-200'
                                    }`}
                                  />
                                  <div className="flex items-center gap-1 text-[11px]">
                                    {done && (
                                      <CheckCircle2 className="w-3 h-3 text-teal-700 shrink-0" />
                                    )}
                                    <span
                                      className={
                                        done ? 'font-semibold text-slate-900' : 'text-slate-400'
                                      }
                                    >
                                      {st.labelEn}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Assigned Staff */}
                      {assignedStaff && (
                        <div className="px-4 py-3 bg-slate-50/50 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
                            <span className="text-slate-700 truncate">
                              <strong>{assignedStaff.name}</strong> ({assignedStaff.role})
                            </span>
                          </div>
                          <a
                            href={`tel:+91${assignedStaff.phone}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-teal-800 hover:underline shrink-0"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{assignedStaff.phone}</span>
                          </a>
                        </div>
                      )}

                      {/* Work/Sample Photo Proof Preview (if uploaded by staff) */}
                      {booking.workProofImage && (
                        <div className="px-4 py-3 bg-slate-50/40 flex items-center gap-3 text-xs">
                          <img
                            src={booking.workProofImage}
                            alt={`Work proof for ${booking.id}`}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                              <Camera className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                              <span>Staff Work / Sample Photo Proof</span>
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              Verified by {assignedStaff?.name || 'QuickCare Staff'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Services + Report & Invoice Downloads */}
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-slate-700 space-y-0.5">
                          <p className="font-semibold text-slate-900">
                            {booking.items.map((i) => i.nameEn).join(', ')}
                          </p>
                          <p className="text-slate-500 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            <span>{booking.paymentMode}</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onBookAgain && booking.items.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onBookAgain(booking)}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Book Again</span>
                            </button>
                          )}
                          {booking.reportUrl && (
                            <a
                              href={booking.reportUrl}
                              download={
                                isDataUrlReport
                                  ? booking.reportName || `${booking.id}_Report`
                                  : undefined
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              {isDataUrlReport ? (
                                <Download className="w-3.5 h-3.5" />
                              ) : (
                                <ExternalLink className="w-3.5 h-3.5" />
                              )}
                              <span>Download Report</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(booking)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {booking.reportUrl ? (
                              <Receipt className="w-3.5 h-3.5 text-teal-700" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-teal-700" />
                            )}
                            <span>Digital Invoice</span>
                          </button>
                        </div>
                      </div>

                      {/* 1-5 Star Rating & Review for Completed Bookings */}
                      {booking.status === 'Completed' && (
                        <div className="p-4 bg-amber-50/40">
                          {booking.customerRating ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900">
                                  Your Rating · आपकी रेटिंग
                                </p>
                                <div className="flex items-center gap-0.5" aria-label={`${booking.customerRating} out of 5 stars`}>
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`w-4 h-4 ${
                                        star <= booking.customerRating!
                                          ? 'fill-amber-400 text-amber-500'
                                          : 'text-slate-300'
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                              {booking.customerReview && (
                                <p className="text-xs text-slate-700 italic">
                                  &ldquo;{booking.customerReview}&rdquo;
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900">
                                  Rate {assignedStaff ? assignedStaff.name : 'Service Quality'} (1–5 Stars)
                                </p>
                                <div className="flex items-center gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => {
                                    const currentStars = ratingDrafts[booking.id]?.stars ?? 5;
                                    return (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() =>
                                          setRatingDrafts((prev) => ({
                                            ...prev,
                                            [booking.id]: {
                                              stars: star,
                                              review: prev[booking.id]?.review || '',
                                            },
                                          }))
                                        }
                                        aria-label={`Rate ${star} stars`}
                                        className="p-1 cursor-pointer"
                                      >
                                        <Star
                                          className={`w-5 h-5 transition-colors ${
                                            star <= currentStars
                                              ? 'fill-amber-400 text-amber-500'
                                              : 'text-slate-300 hover:text-amber-400'
                                          }`}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={ratingDrafts[booking.id]?.review || ''}
                                  onChange={(e) =>
                                    setRatingDrafts((prev) => ({
                                      ...prev,
                                      [booking.id]: {
                                        stars: prev[booking.id]?.stars ?? 5,
                                        review: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Write a short review (optional) · अपना अनुभव लिखें..."
                                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-teal-700"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRatingSubmit(booking.id)}
                                  className="min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                                >
                                  Submit Rating
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
