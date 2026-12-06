import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  ClipboardList,
  LogOut,
  Minus,
  Plus,
  Settings2,
  Store,
} from 'lucide-react';
import { getTodayISO } from '../data/seedData';
import { formatDisplayDate, formatINR } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  BookingServiceLine,
  PaymentMode,
  SERVICE_AREAS,
  ServiceItem,
  TIME_SLOTS,
} from '../types';
import { BrandLogoMark } from './BrandLogo';

interface ShopPartnerDashboardProps {
  onBackToPortal: () => void;
  onOpenAuth: () => void;
}

type ShopTab = 'orders' | 'services' | 'walkin';

export const ShopPartnerDashboard: React.FC<ShopPartnerDashboardProps> = ({
  onBackToPortal,
  onOpenAuth,
}) => {
  const {
    activeShop,
    categories,
    services,
    bookings,
    logoutShop,
    submitPartnerService,
    createBooking,
  } = useQuickCareStore();

  const [activeTab, setActiveTab] = useState<ShopTab>('orders');

  // Add Shop Service form state
  const [srvNameEn, setSrvNameEn] = useState('');
  const [srvNameHi, setSrvNameHi] = useState('');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvBaseCost, setSrvBaseCost] = useState('');
  const [srvTurnaround, setSrvTurnaround] = useState('Same-day visit');
  const [srvDesc, setSrvDesc] = useState('');

  // Walk-in Booking form state
  const [walkName, setWalkName] = useState('');
  const [walkMobile, setWalkMobile] = useState('');
  const [walkAddress, setWalkAddress] = useState('');
  const [walkDate, setWalkDate] = useState(getTodayISO());
  const [walkSlot, setWalkSlot] = useState<string>(TIME_SLOTS[1].value);
  const [walkPayment, setWalkPayment] = useState<PaymentMode>('Cash / UPI on Visit');
  const [walkCart, setWalkCart] = useState<BookingServiceLine[]>([]);
  const [walkError, setWalkError] = useState('');

  const shopCategory = useMemo(
    () => categories.find((c) => c.id === activeShop?.categoryId),
    [categories, activeShop]
  );

  // Orders booked for this shop or matching its business category
  const shopOrders = useMemo(() => {
    if (!activeShop) return [];
    return bookings.filter(
      (b) =>
        b.partnerShopId === activeShop.id ||
        b.items.some((item) => item.category === activeShop.categoryId)
    );
  }, [bookings, activeShop]);

  // Services submitted by this shop + active services in its category
  const submittedServices = useMemo(() => {
    if (!activeShop) return [];
    return services.filter((s) => s.partnerShopId === activeShop.id);
  }, [services, activeShop]);

  const categoryServices = useMemo(() => {
    if (!activeShop) return [];
    return services.filter((s) => s.active && s.category === activeShop.categoryId);
  }, [services, activeShop]);

  // Net Earnings vs Platform Commission Split
  const finance = useMemo(() => {
    if (!activeShop) {
      return { grossRevenue: 0, platformCommission: 0, netEarnings: 0, completedOrders: 0 };
    }
    const validOrders = shopOrders.filter((b) => b.status !== 'Cancelled');
    const completedOrders = shopOrders.filter((b) => b.status === 'Completed').length;
    const grossRevenue = validOrders.reduce((sum, b) => sum + b.totalAmount, 0);
    const rate = activeShop.commissionPercent / 100;
    const platformCommission = Math.round(grossRevenue * rate);
    const netEarnings = Math.max(0, grossRevenue - platformCommission);
    return { grossRevenue, platformCommission, netEarnings, completedOrders };
  }, [shopOrders, activeShop]);

  if (!activeShop) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 flex items-center gap-2.5">
              <BrandLogoMark sizeClassName="h-8 w-8" />
              <span className="font-display text-sm sm:text-lg font-extrabold tracking-tight text-[#0f766e] truncate">
                <span className="sm:hidden">QuickCare Partner</span>
                <span className="hidden sm:inline">QuickCare Partner Portal</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Portal</span>
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">Shop / Partner Sign-In Required</h1>
            <p className="text-xs text-slate-600">
              Sign in with your Admin-approved Shop mobile number and 6-digit PIN.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              Open Partner Login · लॉगिन करें
            </button>
          </div>
        </main>
      </div>
    );
  }

  const handleServiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvNameEn.trim()) return;
    const price = Math.max(0, Number(srvPrice) || 0);
    const baseCost = Math.max(
      0,
      Number(srvBaseCost) || Math.round(price * ((100 - activeShop.commissionPercent) / 100))
    );
    submitPartnerService(activeShop.id, {
      category: activeShop.categoryId,
      nameEn: srvNameEn.trim(),
      nameHi: srvNameHi.trim() || srvNameEn.trim(),
      price,
      baseCost,
      descriptionEn: srvDesc.trim() || `Provided by ${activeShop.shopName}, Sultanganj.`,
      descriptionHi: `${activeShop.shopName} द्वारा विश्वसनीय सेवा।`,
      turnaroundEn: srvTurnaround.trim() || 'Same-day visit',
    });
    setSrvNameEn('');
    setSrvNameHi('');
    setSrvPrice('');
    setSrvBaseCost('');
    setSrvDesc('');
  };

  const addToWalkCart = (srv: ServiceItem) => {
    setWalkError('');
    setWalkCart((prev) => {
      const existing = prev.find((i) => i.serviceId === srv.id);
      if (existing) {
        return prev.map((i) =>
          i.serviceId === srv.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          serviceId: srv.id,
          nameEn: srv.nameEn,
          nameHi: srv.nameHi,
          category: srv.category,
          price: srv.price,
          baseCost: srv.baseCost,
          quantity: 1,
        },
      ];
    });
  };

  const updateWalkQty = (serviceId: string, delta: number) => {
    setWalkCart((prev) =>
      prev
        .map((i) => (i.serviceId === serviceId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleWalkInBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = walkMobile.replace(/\D/g, '');
    if (!walkName.trim() || digits.length !== 10) {
      setWalkError('Enter customer name and valid 10-digit mobile number.');
      return;
    }
    if (walkCart.length === 0) {
      setWalkError('Select at least one service for this walk-in booking.');
      return;
    }

    createBooking({
      customerName: walkName.trim(),
      mobile: digits,
      date: walkDate,
      timeSlot: walkSlot,
      address: walkAddress.trim() || `Walk-in at ${activeShop.shopName}`,
      pincode: activeShop.pincode || '813213',
      serviceAreaLabel: SERVICE_AREAS[0].labelEn,
      visitFee: 0,
      paymentMode: walkPayment,
      items: walkCart,
      partnerShopId: activeShop.id,
    });

    setWalkName('');
    setWalkMobile('');
    setWalkAddress('');
    setWalkCart([]);
    setWalkError('');
    setActiveTab('orders');
  };

  const netPercent = 100 - activeShop.commissionPercent;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 w-full max-w-full overflow-x-hidden bg-white border-b border-slate-200 shadow-sm pt-[max(2rem,env(safe-area-inset-top))] sm:pt-3 pb-3 px-3 sm:px-6">
        <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-extrabold text-teal-800 truncate">
                {activeShop.shopName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {activeShop.ownerName} · {shopCategory ? `${shopCategory.icon} ${shopCategory.nameEn}` : activeShop.categoryId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="sm:hidden">Portal</span>
              <span className="hidden sm:inline">Booking Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logoutShop();
                onBackToPortal();
              }}
              className="inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto overflow-x-hidden px-3 sm:px-6 py-6 space-y-6">
        {/* Net Earnings vs Platform Commission Split */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                Net Earnings vs Platform Commission · शुद्ध आय एवं कमीशन विवरण
              </h1>
              <p className="text-xs text-slate-500">
                Standard QuickCare Partner Split: <strong>{netPercent}% Shop Net</strong> ·{' '}
                <strong>{activeShop.commissionPercent}% Platform Commission</strong>
              </p>
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {shopOrders.length} Total Orders · {finance.completedOrders} Completed
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Gross Order Revenue · कुल बुकिंग मूल्य</p>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {formatINR(finance.grossRevenue)}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-xs font-semibold text-amber-900">
                Platform Commission ({activeShop.commissionPercent}%)
              </p>
              <p className="font-mono text-2xl font-bold text-amber-800 tabular-nums mt-1">
                -{formatINR(finance.platformCommission)}
              </p>
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
              <p className="text-xs font-semibold text-teal-900">
                Your Shop Net Earnings ({netPercent}%) · आपकी शुद्ध आय
              </p>
              <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                {formatINR(finance.netEarnings)}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-2.5 w-full rounded-full bg-amber-200 overflow-hidden flex">
              <div
                className="h-full bg-teal-700"
                style={{ width: `${netPercent}%` }}
                aria-label={`Shop net share ${netPercent}%`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 font-medium">
              <span>Shop Partner Share ({netPercent}%)</span>
              <span>QuickCare Platform ({activeShop.commissionPercent}%)</span>
            </div>
          </div>
        </section>

        {/* Partner Tabs */}
        <nav className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto pb-1">
          {(
            [
              {
                id: 'orders' as ShopTab,
                label: `Shop Orders (${shopOrders.length})`,
                Icon: ClipboardList,
              },
              {
                id: 'services' as ShopTab,
                label: `My Services & Pricing (${submittedServices.length})`,
                Icon: Settings2,
              },
              {
                id: 'walkin' as ShopTab,
                label: 'Create Walk-in Booking',
                Icon: CalendarPlus,
              },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 min-h-[42px] px-4 rounded-t-xl text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === id
                  ? 'border-teal-700 text-teal-800 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* TAB 1: SHOP ORDERS */}
        {activeTab === 'orders' && (
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            {shopOrders.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No orders in your category yet. Use &ldquo;Create Walk-in Booking&rdquo; to log a counter customer.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Order / Slot</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Services</th>
                      <th className="py-3 px-4 text-right">Gross</th>
                      <th className="py-3 px-4 text-right">Net ({netPercent}%)</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {shopOrders.map((order) => {
                      const netShare = Math.round(
                        order.totalAmount * (netPercent / 100)
                      );
                      return (
                        <tr key={order.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-mono font-bold text-teal-800">{order.id}</p>
                            <p className="text-xs text-slate-500">
                              {formatDisplayDate(order.date)} · {order.timeSlot}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{order.customerName}</p>
                            <p className="font-mono text-xs text-slate-500 tabular-nums">
                              +91 {order.mobile}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 max-w-[260px]">
                            {order.items.map((i) => i.nameEn).join(', ')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatINR(order.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                            {order.status === 'Cancelled' ? '₹0' : formatINR(netShare)}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                            <span
                              className={
                                order.status === 'Completed'
                                  ? 'text-emerald-700'
                                  : order.status === 'Cancelled'
                                  ? 'text-red-700'
                                  : order.status === 'Assigned'
                                  ? 'text-teal-700'
                                  : 'text-amber-700'
                              }
                            >
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SUBMIT PARTNER SERVICES (PENDING ADMIN REVIEW) */}
        {activeTab === 'services' && (
          <section className="space-y-5">
            <form
              onSubmit={handleServiceSubmit}
              className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Add Shop Service / Price · अपनी नई सेवा जोड़ें
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Submitted services enter <strong>Pending Review</strong> and publish to the Customer Portal once approved by Admin.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={srvNameEn}
                    onChange={(e) => setSrvNameEn(e.target.value)}
                    placeholder="e.g. Vitamin D3 Blood Test or Gas Refill"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hindi Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={srvNameHi}
                    onChange={(e) => setSrvNameHi(e.target.value)}
                    placeholder="उदा. विटामिन डी3 जाँच"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Customer Price (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={srvPrice}
                    onChange={(e) => setSrvPrice(e.target.value)}
                    placeholder="599"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Shop Payout (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={srvBaseCost}
                    onChange={(e) => setSrvBaseCost(e.target.value)}
                    placeholder="Auto 85% if blank"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Turnaround / Note
                  </label>
                  <input
                    type="text"
                    value={srvTurnaround}
                    onChange={(e) => setSrvTurnaround(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={srvDesc}
                    onChange={(e) => setSrvDesc(e.target.value)}
                    placeholder="Brief details for customers"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Submit for Admin Review</span>
                </button>
              </div>
            </form>

            {/* Submitted Shop Services List */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Your Submitted Services ({submittedServices.length})
              </h3>
              {submittedServices.length === 0 ? (
                <p className="text-xs text-slate-500">
                  You haven&apos;t submitted any custom shop services yet. Use the form above to add one.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {submittedServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{srv.nameEn}</p>
                        <p className="text-xs text-slate-500">
                          Price: <strong className="font-mono">{formatINR(srv.price)}</strong> · Payout:{' '}
                          <span className="font-mono">{formatINR(srv.baseCost)}</span>
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          srv.approvalStatus === 'Approved'
                            ? 'text-emerald-700'
                            : srv.approvalStatus === 'Rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {srv.approvalStatus || 'Pending Review'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: CREATE WALK-IN CUSTOMER BOOKING */}
        {activeTab === 'walkin' && (
          <form
            onSubmit={handleWalkInBooking}
            className="rounded-2xl bg-white border border-slate-200 p-5 space-y-5"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Create Walk-in Customer Booking · वॉक-इन बुकिंग दर्ज करें
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log counter or phone customers directly under {activeShop.shopName}.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={walkName}
                  onChange={(e) => setWalkName(e.target.value)}
                  placeholder="Customer full name"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  10-Digit Mobile *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={walkMobile}
                  onChange={(e) =>
                    setWalkMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="9835000000"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Address / Landmark
                </label>
                <input
                  type="text"
                  value={walkAddress}
                  onChange={(e) => setWalkAddress(e.target.value)}
                  placeholder={`Walk-in at ${activeShop.shopName}`}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={walkDate}
                  onChange={(e) => setWalkDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Time Slot
                </label>
                <select
                  value={walkSlot}
                  onChange={(e) => setWalkSlot(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s.id} value={s.value}>
                      {s.value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={walkPayment}
                  onChange={(e) => setWalkPayment(e.target.value as PaymentMode)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="Cash / UPI on Visit">Cash / UPI on Visit</option>
                  <option value="Advance UPI">Advance UPI</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Select Services from {shopCategory?.nameEn || 'Your Category'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {categoryServices.map((srv) => {
                  const qty = walkCart.find((i) => i.serviceId === srv.id)?.quantity ?? 0;
                  return (
                    <div
                      key={srv.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                        qty > 0 ? 'border-teal-600 bg-teal-50/50' : 'border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{srv.nameEn}</p>
                        <p className="font-mono text-xs text-teal-800 font-semibold tabular-nums">
                          {formatINR(srv.price)}
                        </p>
                      </div>
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => addToWalkCart(srv)}
                          className="min-h-[34px] px-3 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Add
                        </button>
                      ) : (
                        <div className="inline-flex items-center rounded-lg border border-teal-700 bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateWalkQty(srv.id, -1)}
                            className="min-h-[32px] min-w-[28px] flex items-center justify-center text-teal-800 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateWalkQty(srv.id, 1)}
                            className="min-h-[32px] min-w-[28px] flex items-center justify-center text-teal-800 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {walkError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {walkError}
              </p>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">Walk-in Total</span>
                <span className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                  {formatINR(walkCart.reduce((s, i) => s + i.price * i.quantity, 0))}
                </span>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Confirm Walk-in Booking</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};
