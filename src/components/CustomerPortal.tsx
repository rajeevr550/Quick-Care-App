import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  FileImage,
  Lock,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Receipt,
  ShoppingBag,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { compressImageFile } from '../lib/imageUtils';
import { buildWhatsAppBookingUrl, formatINR } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  BookingRecord,
  BookingServiceLine,
  CategoryItem,
  CustomerGender,
  PaymentMode,
  ServiceCategory,
  ServiceItem,
} from '../types';
import { BookingDrawer } from './BookingDrawer';
import { BrandLogoMark } from './BrandLogo';
import { CustomerAccountModal } from './CustomerAccountModal';
import { ReceiptModal } from './ReceiptModal';
import { TrackBookingModal } from './TrackBookingModal';
import { AuthRoleTab } from './UnifiedAuthModal';

interface CustomerPortalProps {
  onOpenAdmin: () => void;
  onOpenStaffDashboard: () => void;
  onOpenShopDashboard: () => void;
  onOpenCustomerRegister: () => void;
  onOpenUnifiedAuth: (role?: AuthRoleTab) => void;
  openCustomerDashTrigger?: number;
}

function getCategorySubtitle(category: CategoryItem, categoryServices: ServiceItem[]): string {
  switch (category.id) {
    case 'health':
      return 'CBC, Sugar, Thyroid, Full Body & home lab tests';
    case 'home':
      return 'Electrician, plumber & inverter doorstep repair';
    case 'appliances':
      return 'AC jet service, fridge, washing machine & RO';
    case 'doctor':
      return 'General physician, eye & ortho clinic slots';
    case 'auto':
      return 'Bike service, car foam wash & battery jumpstart';
    case 'cleaning':
      return 'Deep home cleaning, water tank & pest control';
    case 'salon':
      return "Men's grooming & women's glow facial at home";
    case 'medicine':
      return 'Upload medicine slip & doorstep pharmacy delivery';
    default: {
      const previewNames = categoryServices
        .slice(0, 3)
        .map((s) => s.nameEn)
        .join(', ');
      return previewNames || 'Verified doorstep service in Sultanganj';
    }
  }
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  onOpenAdmin,
  onOpenUnifiedAuth,
  openCustomerDashTrigger = 0,
}) => {
  const {
    categories,
    services,
    customerProfile,
    appSettings,
    createBooking,
    updateCustomerProfile,
    pushToast,
  } = useQuickCareStore();

  const supportDigits = (appSettings.adminWhatsappNumber || '919876543210').replace(/\D/g, '');
  const normalizedSupportWa = supportDigits.length === 10 ? `91${supportDigits}` : supportDigits;
  const supportCallHref = `tel:+${normalizedSupportWa}`;
  const supportWhatsAppHref = `https://wa.me/${normalizedSupportWa}?text=${encodeURIComponent(
    'Hello QuickCare Services Sultanganj, I need help with booking a service.'
  )}`;

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.active)
        .sort((a, b) => a.displayOrder - b.displayOrder || a.nameEn.localeCompare(b.nameEn)),
    [categories]
  );

  // Step 1 when null (Category Selection Home Page); Step 2 when set (Dedicated Category Services Page)
  const [selectedCategoryId, setSelectedCategoryId] = useState<ServiceCategory | null>(null);
  const [cart, setCart] = useState<BookingServiceLine[]>([]);
  const [prescriptionImage, setPrescriptionImage] = useState<string | undefined>(undefined);
  const [prescriptionName, setPrescriptionName] = useState<string | undefined>(undefined);

  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isTrackOpen, setIsTrackOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<BookingRecord | null>(null);
  const [confirmationBanner, setConfirmationBanner] = useState<BookingRecord | null>(null);

  // Open Customer Dashboard automatically after OTP login from UnifiedAuthModal
  useEffect(() => {
    if (openCustomerDashTrigger > 0 && customerProfile) {
      setIsAccountOpen(true);
    }
  }, [openCustomerDashTrigger, customerProfile]);

  // If Admin hides or deletes the currently viewed category, return cleanly to Step 1
  useEffect(() => {
    if (
      selectedCategoryId !== null &&
      !activeCategories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId(null);
    }
  }, [activeCategories, selectedCategoryId]);

  const activeServicesByCategory = useMemo(() => {
    const map: Record<string, ServiceItem[]> = {};
    for (const s of services) {
      if (!s.active) continue;
      if (!map[s.category]) map[s.category] = [];
      map[s.category].push(s);
    }
    return map;
  }, [services]);

  const selectedCategoryObj = useMemo(
    () =>
      selectedCategoryId
        ? activeCategories.find((c) => c.id === selectedCategoryId) || null
        : null,
    [activeCategories, selectedCategoryId]
  );

  const visibleServices = useMemo(
    () => (selectedCategoryId ? activeServicesByCategory[selectedCategoryId] || [] : []),
    [activeServicesByCategory, selectedCategoryId]
  );

  const showPrescriptionWidget = useMemo(
    () =>
      selectedCategoryId === 'health' ||
      visibleServices.some((s) => Boolean(s.isPrescriptionService)),
    [selectedCategoryId, visibleServices]
  );

  const cartItemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );
  const hasQuoteInCart = useMemo(() => cart.some((item) => item.price === 0), [cart]);

  const getCartQty = (serviceId: string) =>
    cart.find((c) => c.serviceId === serviceId)?.quantity ?? 0;

  const openCategory = (categoryId: ServiceCategory) => {
    setSelectedCategoryId(categoryId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToCategories = () => {
    setSelectedCategoryId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddService = (service: ServiceItem) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.serviceId === service.id);
      if (existing) {
        if (service.price === 0) return prev;
        return prev.map((item) =>
          item.serviceId === service.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          serviceId: service.id,
          nameEn: service.nameEn,
          nameHi: service.nameHi,
          category: service.category,
          price: service.price,
          baseCost: service.baseCost,
          priceLabel: service.priceLabel,
          quantity: 1,
        },
      ];
    });
  };

  const handleUpdateQty = (serviceId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.serviceId === serviceId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (serviceId: string) => {
    setCart((prev) => prev.filter((item) => item.serviceId !== serviceId));
  };

  const handlePrescriptionUpload = async (file: File) => {
    try {
      const dataUrl = await compressImageFile(file);
      setPrescriptionImage(dataUrl);
      setPrescriptionName(file.name);

      const rxService =
        services.find(
          (s) =>
            s.category === selectedCategoryId && s.isPrescriptionService && s.active
        ) || services.find((s) => s.isPrescriptionService && s.active);
      if (rxService && getCartQty(rxService.id) === 0) {
        handleAddService(rxService);
      }
      pushToast(
        selectedCategoryId === 'medicine'
          ? 'Medicine Slip Attached · दवा का पर्चा जुड़ा'
          : 'Prescription Attached · पर्चा अपलोड हुआ',
        `${file.name} added to your booking`,
        'teal'
      );
    } catch {
      pushToast('Could not read image', 'Please choose a JPG or PNG photo', 'amber');
    }
  };

  const handleClearPrescription = () => {
    setPrescriptionImage(undefined);
    setPrescriptionName(undefined);
  };

  const handleBookAgain = (booking: BookingRecord) => {
    if (!booking.items || booking.items.length === 0) return;
    const restoredItems: BookingServiceLine[] = booking.items.map((item) => {
      const liveService = services.find((s) => s.id === item.serviceId);
      if (liveService) {
        return {
          serviceId: liveService.id,
          nameEn: liveService.nameEn,
          nameHi: liveService.nameHi,
          category: liveService.category,
          price: liveService.price,
          baseCost: liveService.baseCost,
          priceLabel: liveService.priceLabel,
          quantity: item.quantity,
        };
      }
      return { ...item };
    });
    setCart(restoredItems);
    setIsAccountOpen(false);
    setIsDrawerOpen(true);
    pushToast(
      'Services Loaded for Repeat Order',
      `Added ${restoredItems.length} item(s) from ${booking.id} to checkout`,
      'teal'
    );
  };

  const handleConfirmBooking = (formData: {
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
  }) => {
    const newBooking = createBooking({
      ...formData,
      items: cart,
      prescriptionImage,
      prescriptionName,
    });

    if (customerProfile) {
      updateCustomerProfile({
        name: formData.customerName,
        address: formData.address,
        pincode: formData.pincode,
        serviceAreaId: formData.serviceAreaLabel.toLowerCase().includes('nearby')
          ? 'nearby-villages'
          : 'sultanganj-town',
      });
    }

    const waUrl = buildWhatsAppBookingUrl(newBooking, appSettings.adminWhatsappNumber);
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setIsDrawerOpen(false);
    setConfirmationBanner(newBooking);
    setConfirmedReceipt(newBooking);
    setCart([]);
    setPrescriptionImage(undefined);
    setPrescriptionName(undefined);
  };

  const hasOpenModal = isDrawerOpen || isAccountOpen || isTrackOpen || Boolean(confirmedReceipt);
  const isStep2 = selectedCategoryId !== null && selectedCategoryObj !== null;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-slate-50 text-slate-900">
      {/* Strictly Sticky Android WebView & Mobile-Safe Top Header */}
      <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              backToCategories();
            }}
            className="min-w-0 flex-1 flex items-center gap-2.5"
          >
            <BrandLogoMark sizeClassName="h-8 w-8" />
            <span className="min-w-0 block">
              <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f766e] leading-tight truncate">
                QuickCare
              </span>
              <span className="block text-[11px] font-medium text-slate-500 leading-tight truncate">
                Sultanganj
              </span>
            </span>
          </a>

          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => (customerProfile ? setIsAccountOpen(true) : setIsTrackOpen(true))}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50/90 hover:bg-teal-100 text-teal-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span className="sm:hidden">Bookings</span>
              <span className="hidden sm:inline">My Bookings</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (customerProfile) {
                  setIsAccountOpen(true);
                } else {
                  onOpenUnifiedAuth('customer');
                }
              }}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              {customerProfile ? (
                <>
                  <span className="max-w-[64px] sm:max-w-none truncate">
                    {customerProfile.name?.trim()
                      ? customerProfile.name.trim().split(' ')[0]
                      : 'Account'}
                  </span>
                  {customerProfile.name?.trim() && (
                    <span className="hidden sm:inline">· Account</span>
                  )}
                </>
              ) : (
                <>
                  <span className="sm:hidden">Login</span>
                  <span className="hidden sm:inline">Login / Register</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Automated On-Screen Booking Confirmation Banner (after checkout) */}
      {confirmationBanner && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-50 border-b border-emerald-200 no-print"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <p className="font-bold text-emerald-950">
                  Booking Confirmed! ID:{' '}
                  <span className="font-mono">{confirmationBanner.id}</span> · OTP:{' '}
                  <span className="font-mono">{confirmationBanner.serviceOtp}</span>
                </p>
                <p className="text-emerald-800 mt-0.5">
                  Auto-WhatsApp summary sent to QuickCare Desk (+{appSettings.adminWhatsappNumber})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={buildWhatsAppBookingUrl(confirmationBanner, appSettings.adminWhatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setConfirmedReceipt(confirmationBanner)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/50 text-emerald-900 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmationBanner(null)}
                aria-label="Dismiss confirmation banner"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 1: CLEAN CATEGORY SELECTION HOME PAGE                        */}
      {/* ================================================================= */}
      {!isStep2 ? (
        <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-12 flex flex-col justify-center">
          <div className="text-center max-w-xl mx-auto space-y-1.5 mb-6 sm:mb-9">
            <p className="text-xs font-semibold text-teal-700 tracking-wide">
              Sultanganj &amp; Nearby Areas · सुलतानगंज
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              What Do You Need Today?
            </h1>
            <p className="text-xs sm:text-base text-slate-600">
              अपनी आवश्यकता के अनुसार सेवा श्रेणी चुनें — घर पर भरोसेमंद सेवा
            </p>
          </div>

          {activeCategories.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2 max-w-md mx-auto">
              <p className="text-base font-bold text-slate-900">No active categories yet</p>
              <p className="text-xs text-slate-500">
                Please enable a service category from the Admin Dashboard.
              </p>
            </div>
          ) : (
            <div
              className={`grid gap-3 sm:gap-5 ${
                activeCategories.length === 1
                  ? 'grid-cols-1 max-w-md mx-auto w-full'
                  : 'grid-cols-2'
              }`}
            >
              {activeCategories.map((cat) => {
                const catServices = activeServicesByCategory[cat.id] || [];
                const count = catServices.length;
                const subtitle = getCategorySubtitle(cat, catServices);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCategory(cat.id)}
                    className="group w-full min-w-0 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 hover:bg-teal-50/25 p-3.5 sm:p-5 text-left transition-all active:scale-[0.98] flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-2.5 sm:space-y-3 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          aria-hidden="true"
                          className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-2xl sm:text-3xl shrink-0 group-hover:bg-teal-100/70 transition-colors"
                        >
                          {cat.icon}
                        </span>
                        <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-slate-100 group-hover:bg-teal-700 text-slate-500 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h2 className="font-display text-sm sm:text-lg font-extrabold text-slate-900 group-hover:text-teal-800 leading-snug line-clamp-2">
                          {cat.nameEn}
                        </h2>
                        {cat.nameHi && (
                          <p className="text-[11px] sm:text-sm font-semibold text-teal-700 mt-0.5 truncate">
                            {cat.nameHi}
                          </p>
                        )}
                        <p className="text-[11px] sm:text-xs text-slate-500 mt-1.5 line-clamp-1">
                          {subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
                      <span className="font-mono font-bold text-slate-700 tabular-nums truncate">
                        {count} {count === 1 ? 'Service' : 'Services'}
                      </span>
                      <span className="font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5 shrink-0">
                        <span className="hidden sm:inline">Explore</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </main>
      ) : (
        /* ================================================================= */
        /* STEP 2: DEDICATED CATEGORY SERVICES & BOOKING VIEW                */
        /* ================================================================= */
        <main
          className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5 ${
            cartItemCount > 0 ? 'pb-24' : 'pb-12'
          }`}
        >
          {/* Back to Categories Bar + Selected Category Title */}
          <div className="flex flex-col gap-3 pb-4 border-b border-slate-200">
            <div>
              <button
                type="button"
                data-android-modal-close={!hasOpenModal ? 'true' : undefined}
                onClick={backToCategories}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 hover:border-teal-600 hover:text-teal-800 text-slate-800 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Back to Categories · श्रेणियाँ</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-2xl shrink-0"
                >
                  {selectedCategoryObj.icon}
                </span>
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight truncate">
                    {selectedCategoryObj.nameEn}
                  </h1>
                  {selectedCategoryObj.nameHi && (
                    <p className="text-xs sm:text-sm font-semibold text-teal-700 truncate">
                      {selectedCategoryObj.nameHi}
                    </p>
                  )}
                </div>
              </div>

              <span className="font-mono text-xs font-bold text-slate-600 tabular-nums shrink-0">
                {visibleServices.length}{' '}
                {visibleServices.length === 1 ? 'Service' : 'Services'}
              </span>
            </div>
          </div>

          {/* Doctor Prescription Upload Widget (Only inside Health / Rx categories) */}
          {showPrescriptionWidget && (
            <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    {selectedCategoryId === 'medicine'
                      ? 'Have a Medicine Slip? · क्या आपके पास दवा का पर्चा है?'
                      : "Have a Doctor's Prescription? · क्या आपके पास डॉक्टर का पर्चा है?"}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedCategoryId === 'medicine'
                      ? 'Upload your medicine slip for ₹0 booking — our pharmacy desk will confirm rates & deliver fast.'
                      : 'Upload a photo for ₹0 booking — our Sultanganj desk will call with exact test rates.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {prescriptionImage ? (
                  <div className="flex items-center gap-2.5 bg-teal-50 border border-teal-200 rounded-xl px-3 py-1.5">
                    <img
                      src={prescriptionImage}
                      alt="Uploaded prescription preview"
                      className="w-9 h-9 rounded-lg object-cover border border-teal-200 shrink-0"
                    />
                    <div className="min-w-0 max-w-[130px]">
                      <p className="text-xs font-semibold text-teal-900 truncate">
                        {prescriptionName || 'Prescription'}
                      </p>
                      <p className="text-[11px] text-teal-700">Attached</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearPrescription}
                      aria-label="Remove uploaded prescription"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer">
                    <FileImage className="w-4 h-4 shrink-0" />
                    <span>
                      {selectedCategoryId === 'medicine'
                        ? 'Upload Medicine Slip'
                        : 'Upload Prescription'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handlePrescriptionUpload(file);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Services Grid for the Selected Category ONLY */}
          {visibleServices.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-3">
              <p className="text-3xl" aria-hidden="true">
                {selectedCategoryObj.icon}
              </p>
              <h2 className="text-base font-bold text-slate-900">
                Services coming soon in {selectedCategoryObj.nameEn}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                इस श्रेणी में नई सेवाएं जल्द जोड़ी जा रही हैं। आप अन्य श्रेणियों से बुकिंग कर सकते हैं।
              </p>
              <button
                type="button"
                onClick={backToCategories}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Categories</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleServices.map((service) => {
                const qty = getCartQty(service.id);
                const isAdded = qty > 0;
                return (
                  <article
                    key={service.id}
                    className={`rounded-2xl bg-white border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isAdded ? 'border-teal-600 ring-1 ring-teal-600/20' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                            {service.nameEn}
                          </h2>
                          <p className="text-sm font-medium text-teal-800 mt-0.5">
                            {service.nameHi}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {service.price === 0 && service.priceLabel
                              ? '₹0'
                              : formatINR(service.price)}
                          </p>
                          {service.price === 0 && service.priceLabel && (
                            <p className="text-[11px] font-medium text-teal-700 whitespace-nowrap">
                              Quote on Call
                            </p>
                          )}
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed pt-1">
                        {service.descriptionEn}
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {service.descriptionHi}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <p className="text-xs text-slate-500 truncate">{service.turnaroundEn}</p>

                      <div className="flex items-center gap-2 shrink-0">
                        {service.isPrescriptionService && (
                          <label className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100 transition-colors whitespace-nowrap cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{prescriptionImage ? 'Change Photo' : 'Attach Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handlePrescriptionUpload(file);
                              }}
                            />
                          </label>
                        )}

                        {!isAdded ? (
                          <button
                            type="button"
                            onClick={() => handleAddService(service)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Add · जोड़ें</span>
                          </button>
                        ) : service.price === 0 ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(service.id)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-teal-50 border border-teal-300 text-teal-800 text-sm font-semibold hover:bg-teal-100 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Added</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center rounded-xl border border-teal-700 bg-teal-50 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(service.id, -1)}
                              aria-label={`Remove one ${service.nameEn}`}
                              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center font-mono text-sm font-bold text-teal-900 tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(service.id, 1)}
                              aria-label={`Add one more ${service.nameEn}`}
                              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* Clean Compact Footer (Home Page — Step 1) */}
      {!isStep2 && (
        <footer className="bg-white border-t border-slate-200 mt-auto">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <a
                href={supportCallHref}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Call Support</span>
              </a>
              <a
                href={supportWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Help</span>
              </a>
            </div>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <span>QuickCare Services · Sultanganj</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-teal-700 font-medium transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Admin Login</span>
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Sticky Bottom Cart Bar (Shown on Step 2 when services are added) */}
      {isStep2 && cartItemCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-teal-800 text-white border-t border-teal-700 shadow-2xl no-print">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-700 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4 text-teal-100" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-teal-100 truncate">
                  {cartItemCount} {cartItemCount === 1 ? 'Service' : 'Services'} Selected ·{' '}
                  {cartItemCount} सेवाएं
                </p>
                <p className="font-mono text-base font-bold tabular-nums leading-tight">
                  {hasQuoteInCart ? `${formatINR(cartTotal)} + Quote` : formatINR(cartTotal)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 sm:px-5 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Proceed to Book · आगे बढ़ें</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Modals & Checkout Drawer */}
      <CustomerAccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        onOpenInvoice={(booking) => {
          setIsAccountOpen(false);
          setConfirmedReceipt(booking);
        }}
        onStartNewBooking={() => backToCategories()}
        onBookAgain={handleBookAgain}
      />

      <TrackBookingModal
        isOpen={isTrackOpen}
        onClose={() => setIsTrackOpen(false)}
        onOpenInvoice={(booking) => {
          setIsTrackOpen(false);
          setConfirmedReceipt(booking);
        }}
      />

      <BookingDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        prescriptionImage={prescriptionImage}
        prescriptionName={prescriptionName}
        onUploadPrescription={handlePrescriptionUpload}
        onClearPrescription={handleClearPrescription}
        onOpenLogin={() => {
          setIsDrawerOpen(false);
          onOpenUnifiedAuth('customer');
        }}
        onConfirmBooking={handleConfirmBooking}
      />

      <ReceiptModal
        booking={confirmedReceipt}
        onClose={() => setConfirmedReceipt(null)}
      />
    </div>
  );
};
