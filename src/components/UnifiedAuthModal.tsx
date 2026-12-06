import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gift,
  Lock,
  MessageCircle,
  ShieldCheck,
  Store,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  ADMIN_PIN,
  QUICKCARE_WHATSAPP_NUMBER,
  STAFF_SPECIALTIES,
  isValidSixDigitPin,
  normalizeSixDigitPin,
} from '../types';
import { BrandLogoMark } from './BrandLogo';

export type AuthRoleTab = 'customer' | 'staff' | 'shop' | 'admin';

interface UnifiedAuthModalProps {
  isOpen: boolean;
  initialRole?: AuthRoleTab;
  onClose: () => void;
  onOpenCustomerRegister?: () => void;
  onCustomerLoggedIn: () => void;
  onStaffLoggedIn: () => void;
  onShopLoggedIn: () => void;
  onAdminLoggedIn: () => void;
}

export const UnifiedAuthModal: React.FC<UnifiedAuthModalProps> = ({
  isOpen,
  initialRole = 'customer',
  onClose,
  onCustomerLoggedIn,
  onStaffLoggedIn,
  onShopLoggedIn,
  onAdminLoggedIn,
}) => {
  const {
    categories,
    appSettings,
    loginCustomerWithPin,
    signupCustomerWithPin,
    loginStaff,
    registerStaff,
    loginShop,
    registerShop,
  } = useQuickCareStore();

  const [roleTab, setRoleTab] = useState<AuthRoleTab>(initialRole);
  const [authError, setAuthError] = useState('');
  const [pendingNotice, setPendingNotice] = useState<{ title: string; detail: string } | null>(
    null
  );

  // Separate Customer Login & Signup state (Mobile + 6-Digit PIN + optional Referral on Signup)
  const [custMode, setCustMode] = useState<'login' | 'signup'>('login');
  const [custMobile, setCustMobile] = useState('');
  const [custPin, setCustPin] = useState('');
  const [custReferralCode, setCustReferralCode] = useState('');
  const [showForgotPinHelp, setShowForgotPinHelp] = useState(false);

  // Field Staff Login/Signup state
  const [staffMode, setStaffMode] = useState<'login' | 'signup'>('login');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffSpecialties, setStaffSpecialties] = useState<string[]>([STAFF_SPECIALTIES[0]]);
  const [staffArea, setStaffArea] = useState('');
  const [staffPincode, setStaffPincode] = useState('813213');

  const toggleStaffSpecialty = (roleName: string) => {
    setStaffSpecialties((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]
    );
    setAuthError('');
  };

  // Shop / Partner Login/Signup state
  const [shopMode, setShopMode] = useState<'login' | 'signup'>('login');
  const [shopMobile, setShopMobile] = useState('');
  const [shopPin, setShopPin] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopOwner, setShopOwner] = useState('');
  const [shopCategoryId, setShopCategoryId] = useState(categories[0]?.id || 'home');
  const [shopAddress, setShopAddress] = useState('');

  // Admin 6-Digit PIN state
  const [adminPinInput, setAdminPinInput] = useState('');

  if (!isOpen) return null;

  const switchRole = (next: AuthRoleTab) => {
    setRoleTab(next);
    setAuthError('');
    setPendingNotice(null);
    setShowForgotPinHelp(false);
  };

  const switchCustomerMode = (mode: 'login' | 'signup') => {
    setCustMode(mode);
    setAuthError('');
    setShowForgotPinHelp(false);
  };

  const adminWaDigits = (() => {
    const raw = (appSettings.adminWhatsappNumber || QUICKCARE_WHATSAPP_NUMBER).replace(/\D/g, '');
    return raw.length === 10 ? `91${raw}` : raw || QUICKCARE_WHATSAPP_NUMBER;
  })();

  const forgotPinWhatsAppUrl = `https://wa.me/${adminWaDigits}?text=${encodeURIComponent(
    `Namaste QuickCare Support, I forgot my 6-digit Customer PIN.${
      custMobile.length === 10 ? ` My registered mobile number is +91 ${custMobile}.` : ''
    } Please help reset my PIN.`
  )}`;

  // --- Customer Login / Signup Handler ---
  const handleCustomerPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const cleanMobile = custMobile.replace(/\D/g, '').slice(0, 10);
    const cleanPin = custPin.replace(/\D/g, '').slice(0, 6);

    if (cleanMobile.length !== 10) {
      setAuthError('Enter a valid 10-digit mobile number · सही 10 अंकों का मोबाइल नंबर डालें।');
      return;
    }
    if (!isValidSixDigitPin(cleanPin)) {
      setAuthError(
        custMode === 'login'
          ? 'Enter a valid 6-digit numeric PIN · 6 अंकों का पिन दर्ज करें।'
          : 'Create a valid 6-digit numeric PIN · 6 अंकों का पिन बनाएं।'
      );
      return;
    }

    const res =
      custMode === 'login'
        ? loginCustomerWithPin(cleanMobile, cleanPin)
        : signupCustomerWithPin(cleanMobile, cleanPin, custReferralCode);

    if (!res.ok) {
      setAuthError(res.error || (custMode === 'login' ? 'Could not sign in.' : 'Could not sign up.'));
      return;
    }
    setCustPin('');
    setCustReferralCode('');
    setAuthError('');
    setShowForgotPinHelp(false);
    onCustomerLoggedIn();
  };

  // --- Field Staff Handlers ---
  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setPendingNotice(null);

    const cleanPin = staffPin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanPin)) {
      setAuthError('Security PIN must be exactly 6 numeric digits · 6 अंकों का पिन डालें।');
      return;
    }

    if (staffMode === 'login') {
      const res = loginStaff(staffPhone, cleanPin);
      if (!res.ok) {
        setAuthError(res.error || 'Login failed.');
        return;
      }
      onStaffLoggedIn();
      return;
    }

    if (staffSpecialties.length === 0) {
      setAuthError('Select at least one Specialty Role / Skill · कम से कम एक कौशल चुनें।');
      return;
    }

    const res = registerStaff({
      name: staffName,
      phone: staffPhone,
      specialties: staffSpecialties,
      specialty: staffSpecialties.join(', '),
      area: staffArea,
      pincode: staffPincode,
      pin: cleanPin,
    });
    if (!res.ok) {
      setAuthError(res.error || 'Could not register.');
      return;
    }
    setPendingNotice({
      title: 'Staff Registration Pending Approval · एडमिन स्वीकृति प्रतीक्षित',
      detail: `${staffName.trim()} (+91 ${staffPhone}) has been submitted with status "Pending Approval". Once approved by Admin, sign in here with your mobile & 6-digit PIN.`,
    });
    setStaffMode('login');
  };

  // --- Shop / Partner Handlers ---
  const handleShopSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setPendingNotice(null);

    const cleanPin = shopPin.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanPin)) {
      setAuthError('Security PIN must be exactly 6 numeric digits · 6 अंकों का पिन डालें।');
      return;
    }

    if (shopMode === 'login') {
      const res = loginShop(shopMobile, cleanPin);
      if (!res.ok) {
        setAuthError(res.error || 'Login failed.');
        return;
      }
      onShopLoggedIn();
      return;
    }

    const res = registerShop({
      shopName,
      ownerName: shopOwner,
      mobile: shopMobile,
      categoryId: shopCategoryId,
      address: shopAddress,
      pin: cleanPin,
    });
    if (!res.ok) {
      setAuthError(res.error || 'Could not register shop.');
      return;
    }
    setPendingNotice({
      title: 'Shop Registration Pending Approval · एडमिन स्वीकृति प्रतीक्षित',
      detail: `${shopName.trim()} (+91 ${shopMobile}) has been submitted for Admin approval. Once approved, log in with your mobile & 6-digit PIN.`,
    });
    setShopMode('login');
  };

  // --- Admin 6-Digit PIN Handler ---
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanInput = adminPinInput.replace(/\D/g, '').slice(0, 6);
    if (!isValidSixDigitPin(cleanInput)) {
      setAuthError('Enter a valid 6-digit Admin PIN · 6 अंकों का एडमिन पिन दर्ज करें।');
      return;
    }
    const expectedPin = normalizeSixDigitPin(appSettings.adminPin, ADMIN_PIN);
    if (cleanInput === expectedPin) {
      try {
        window.sessionStorage.setItem('quickcare_admin_auth', '1');
      } catch {
        // Ignore
      }
      setAdminPinInput('');
      setAuthError('');
      onAdminLoggedIn();
    } else {
      setAuthError('Incorrect 6-digit Admin PIN · गलत एडमिन पिन।');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unified-auth-title"
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <div className="min-w-0">
              <h2
                id="unified-auth-title"
                className="text-base sm:text-lg font-extrabold text-[#0f766e] leading-tight truncate"
              >
                QuickCare Login · लॉगिन
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Customer, Field Staff, Shop Partner, or Admin portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Role Selector Tabs */}
        <div className="px-5 pt-4 shrink-0">
          <div
            role="tablist"
            aria-label="Account role selector"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
          >
            {(
              [
                { id: 'customer' as AuthRoleTab, label: 'Customer', Icon: User },
                { id: 'staff' as AuthRoleTab, label: 'Field Staff', Icon: Wrench },
                { id: 'shop' as AuthRoleTab, label: 'Shop / Partner', Icon: Store },
                { id: 'admin' as AuthRoleTab, label: 'Admin', Icon: Lock },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = roleTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchRole(id)}
                  className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {pendingNotice && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-amber-950">{pendingNotice.title}</p>
                <p className="text-amber-800 mt-1 leading-relaxed">{pendingNotice.detail}</p>
              </div>
            </div>
          )}

          {/* ROLE 1: CUSTOMER — SEPARATE LOGIN & SIGNUP TABS */}
          {roleTab === 'customer' && (
            <form onSubmit={handleCustomerPinSubmit} className="space-y-4">
              {/* Separate Login / Signup Tabs */}
              <div
                role="tablist"
                aria-label="Customer login or signup"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={custMode === 'login'}
                  onClick={() => switchCustomerMode('login')}
                  className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    custMode === 'login'
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={custMode === 'signup'}
                  onClick={() => switchCustomerMode('signup')}
                  className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    custMode === 'signup'
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Signup
                </button>
              </div>

              <div>
                <label
                  htmlFor="unified-cust-mobile"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  10-Digit Mobile Number · मोबाइल नंबर *
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-mono text-slate-500">
                    +91
                  </span>
                  <input
                    id="unified-cust-mobile"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={custMobile}
                    onChange={(e) => {
                      setCustMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setAuthError('');
                    }}
                    placeholder="9835011223"
                    className="w-full min-h-[46px] pl-12 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="unified-cust-pin"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {custMode === 'login'
                      ? '6-Digit PIN · 6 अंकों का पिन *'
                      : 'Create 6-Digit PIN · 6 अंकों का पिन बनाएं *'}
                  </label>
                  {custMode === 'login' && (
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
                    id="unified-cust-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={custPin}
                    onChange={(e) => {
                      setCustPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setAuthError('');
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 font-mono text-base tracking-[0.35em] tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              {custMode === 'login' && showForgotPinHelp && (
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

              {custMode === 'signup' && (
                <div>
                  <label
                    htmlFor="unified-cust-referral"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Referral Code (Optional) · रेफरल कोड (वैकल्पिक)
                  </label>
                  <div className="relative flex items-center">
                    <Gift className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      id="unified-cust-referral"
                      type="text"
                      maxLength={24}
                      value={custReferralCode}
                      onChange={(e) => {
                        setCustReferralCode(
                          e.target.value.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 24)
                        );
                        setAuthError('');
                      }}
                      placeholder="e.g. RAHU1223 or DOC10"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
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
                className="w-full min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {custMode === 'login' ? 'Login' : 'Create Account / Signup'}
              </button>
            </form>
          )}

          {/* ROLE 2: FIELD STAFF LOGIN / SIGN UP */}
          {roleTab === 'staff' && (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-1">
                <p className="text-xs font-semibold text-slate-700">
                  Field Technicians &amp; Phlebotomists · फील्ड स्टाफ
                </p>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStaffMode('login');
                      setAuthError('');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      staffMode === 'login' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffMode('signup');
                      setAuthError('');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      staffMode === 'signup' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              {staffMode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name · पूरा नाम *
                    </label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="e.g. Vikash Kumar"
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Specialty Roles / Skills (Multi-Select) · कार्य श्रेणी *
                      </label>
                      <span className="text-[11px] font-semibold text-teal-800 tabular-nums">
                        {staffSpecialties.length} selected
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {STAFF_SPECIALTIES.map((sp) => {
                        const checked = staffSpecialties.includes(sp);
                        return (
                          <label
                            key={sp}
                            className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-teal-700 bg-teal-50/70 text-teal-950 font-semibold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleStaffSpecialty(sp)}
                              className="mt-0.5 w-4 h-4 accent-teal-700 rounded shrink-0"
                            />
                            <span className="leading-snug">{sp}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Working Area · क्षेत्र *
                      </label>
                      <input
                        type="text"
                        required
                        value={staffArea}
                        onChange={(e) => setStaffArea(e.target.value)}
                        placeholder="Station Rd, Bypass Chowk"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pincode *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={staffPincode}
                        onChange={(e) =>
                          setStaffPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={staffPhone}
                    onChange={(e) => {
                      setStaffPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setAuthError('');
                    }}
                    placeholder="9835412098"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Security PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={staffPin}
                    onChange={(e) => {
                      setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setAuthError('');
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.3em] tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              {staffMode === 'login' && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>Demo Approved Staff:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffPhone('9835412098');
                      setStaffPin('123456');
                      setAuthError('');
                    }}
                    className="font-mono font-medium text-teal-700 underline underline-offset-2 cursor-pointer"
                  >
                    Ravi (Phlebotomist) · 9835412098 / 123456
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffPhone('9431876201');
                      setStaffPin('123456');
                      setAuthError('');
                    }}
                    className="font-mono font-medium text-teal-700 underline underline-offset-2 cursor-pointer"
                  >
                    Rajesh (AC Tech) · 9431876201 / 123456
                  </button>
                </div>
              )}

              {staffMode === 'signup' && (
                <p className="text-[11px] text-slate-500">
                  New staff accounts start as <strong>Pending Approval</strong> until verified by Admin.
                </p>
              )}

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {staffMode === 'login'
                  ? 'Sign In to Staff Dashboard · स्टाफ लॉगिन'
                  : 'Submit Staff Registration · रजिस्टर करें'}
              </button>
            </form>
          )}

          {/* ROLE 3: SHOP / PARTNER LOGIN / SIGN UP */}
          {roleTab === 'shop' && (
            <form onSubmit={handleShopSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-1">
                <p className="text-xs font-semibold text-slate-700">
                  Labs, Clinics &amp; Local Service Shops · शॉप पार्टनर
                </p>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShopMode('login');
                      setAuthError('');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      shopMode === 'login' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShopMode('signup');
                      setAuthError('');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      shopMode === 'signup' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Register Shop
                  </button>
                </div>
              </div>

              {shopMode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Shop / Center Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="e.g. Maa Kali Diagnostics"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Owner Name · मालिक का नाम *
                      </label>
                      <input
                        type="text"
                        required
                        value={shopOwner}
                        onChange={(e) => setShopOwner(e.target.value)}
                        placeholder="e.g. Sanjay Verma"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Business Category · व्यवसाय श्रेणी *
                    </label>
                    <select
                      value={shopCategoryId}
                      onChange={(e) => setShopCategoryId(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.icon} {cat.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Shop Address · पूरा पता *
                    </label>
                    <input
                      type="text"
                      required
                      value={shopAddress}
                      onChange={(e) => setShopAddress(e.target.value)}
                      placeholder="Market Road, Near Chowk, Sultanganj"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={shopMobile}
                    onChange={(e) => {
                      setShopMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setAuthError('');
                    }}
                    placeholder="9835200111"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Security PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={shopPin}
                    onChange={(e) => {
                      setShopPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setAuthError('');
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tracking-[0.3em] tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              {shopMode === 'login' && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>Demo Approved Shops:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShopMobile('9835200111');
                      setShopPin('123456');
                      setAuthError('');
                    }}
                    className="font-mono font-medium text-teal-700 underline underline-offset-2 cursor-pointer"
                  >
                    Care Pathology · 9835200111 / 123456
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShopMobile('9431600222');
                      setShopPin('123456');
                      setAuthError('');
                    }}
                    className="font-mono font-medium text-teal-700 underline underline-offset-2 cursor-pointer"
                  >
                    Maa Ganga Cooling · 9431600222 / 123456
                  </button>
                </div>
              )}

              {shopMode === 'signup' && (
                <p className="text-[11px] text-slate-500">
                  New partner shops require Admin approval before going live on QuickCare.
                </p>
              )}

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {shopMode === 'login'
                  ? 'Sign In to Partner Dashboard · शॉप लॉगिन'
                  : 'Register Partner Shop · शॉप रजिस्टर करें'}
              </button>
            </form>
          )}

          {/* ROLE 4: ADMIN 6-DIGIT PIN LOGIN */}
          {roleTab === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">
                    QuickCare Admin Control Desk · एडमिन लॉगिन
                  </p>
                  <p className="mt-0.5">
                    Manage bookings, profit analytics, approvals, categories, staff, and settlements.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Enter 6-Digit Admin PIN · 6 अंकों का एडमिन पिन दर्ज करें
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoFocus
                  required
                  value={adminPinInput}
                  onChange={(e) => {
                    setAdminPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setAuthError('');
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-mono text-xl tracking-[0.4em] text-center tabular-nums focus:outline-none focus:border-teal-700"
                />
                <p className="text-xs text-slate-500 mt-2 text-center">
                  Demo Admin PIN: <strong className="font-mono text-slate-800">123456</strong>
                </p>
              </div>

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-700 text-center">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Unlock Admin Dashboard · एडमिन डैशबोर्ड खोलें
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
