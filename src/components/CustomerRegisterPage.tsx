import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck, Smartphone, UserPlus, Wallet, Users, MapPin } from 'lucide-react';
import { useQuickCareStore } from '../store/useQuickCareStore';
import { isValidSixDigitPin } from '../types';
import { BrandLogoMark } from './BrandLogo';

interface CustomerRegisterPageProps {
  onBackToPortal: () => void;
  onOpenLogin: () => void;
  onRegistered: () => void;
}

export const CustomerRegisterPage: React.FC<CustomerRegisterPageProps> = ({
  onBackToPortal,
  onOpenLogin,
  onRegistered,
}) => {
  const { appSettings, authenticateCustomerWithPin } = useQuickCareStore();

  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
    const cleanPin = pin.replace(/\D/g, '').slice(0, 6);

    if (cleanMobile.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number · सही 10 अंकों का नंबर डालें।');
      return;
    }
    if (!isValidSixDigitPin(cleanPin)) {
      setErrorMsg('Security PIN must be exactly 6 numeric digits · 6 अंकों का पिन डालें।');
      return;
    }

    const res = authenticateCustomerWithPin(cleanMobile, cleanPin);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not sign in.');
      return;
    }

    onRegistered();
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToPortal}
            className="min-w-0 flex-1 flex items-center gap-2.5 text-left cursor-pointer"
          >
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <span className="min-w-0 block">
              <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f766e] leading-tight truncate">
                QuickCare
              </span>
              <span className="block text-[11px] font-medium text-slate-500 leading-tight truncate">
                Customer Login · Sultanganj
              </span>
            </span>
          </button>

          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All Portals</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto overflow-x-hidden px-4 sm:px-6 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-teal-700">
                Fast Customer Access · त्वरित ग्राहक लॉगिन / पंजीकरण
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Sign in or create your account in 10 seconds
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Just enter your 10-digit mobile number and a 6-digit PIN. You only enter your Name
                and Address when placing a booking or editing your Profile.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200">
              <div className="py-3.5 flex items-start gap-3">
                <MapPin className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-slate-900">1-Tap Repeat Checkout</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Save your address once at checkout for faster doorstep bookings next time.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <Wallet className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    ₹{appSettings.orderCashbackAmount} Wallet Cashback on Every Order
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Earn automatic cashback after every completed service plus ₹
                    {appSettings.referralCashbackAmount} referral bonuses.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <Users className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Family Profiles &amp; Digital Reports
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Book lab tests for parents or children and download PDF reports anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 sm:p-7">
              <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Customer Login / Auto-Register · ग्राहक लॉगिन
                  </h2>
                  <p className="text-xs text-slate-500">
                    Only 10-Digit Mobile Number &amp; 6-Digit Security PIN required
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl bg-teal-50/70 border border-teal-100 p-3.5">
                  <Smartphone className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-700 leading-relaxed">
                    New numbers automatically create an account with your 6-digit PIN. Existing
                    customers sign in immediately.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reg-mobile"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    10-Digit Mobile Number · मोबाइल नंबर *
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-sm font-mono text-slate-500">+91</span>
                    <input
                      id="reg-mobile"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      required
                      value={mobile}
                      onChange={(e) => {
                        setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setErrorMsg('');
                      }}
                      placeholder="9835011223"
                      className="w-full min-h-[46px] pl-12 pr-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-pin"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    6-Digit Security PIN · 6 अंकों का सुरक्षा पिन *
                  </label>
                  <div className="relative flex items-center">
                    <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      id="reg-pin"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                        setErrorMsg('');
                      }}
                      placeholder="••••••"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 font-mono text-base tracking-[0.35em] tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  Continue with Mobile &amp; 6-Digit PIN · लॉगिन / रजिस्टर
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
