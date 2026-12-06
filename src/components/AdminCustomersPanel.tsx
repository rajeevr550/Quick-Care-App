import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clock,
  Edit3,
  History,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getTodayISO } from '../data/seedData';
import { formatDisplayDate, formatINR, formatTimestamp } from '../lib/whatsapp';
import { useQuickCareStore } from '../store/useQuickCareStore';
import {
  BookingServiceLine,
  CustomerGender,
  CustomerRecord,
  PaymentMode,
  ServiceItem,
  TIME_SLOTS,
} from '../types';

interface AdminCustomersPanelProps {
  onBookingCreated?: () => void;
}

export const AdminCustomersPanel: React.FC<AdminCustomersPanelProps> = ({
  onBookingCreated,
}) => {
  const {
    customers,
    bookings,
    categories,
    services,
    staff,
    serviceAreas,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    createBooking,
    getWallet,
    adjustCustomerWallet,
    getFamilyMembers,
  } = useQuickCareStore();

  const activeAreas = useMemo(() => {
    const enabled = serviceAreas.filter((a) => a.active);
    return enabled.length > 0 ? enabled : serviceAreas;
  }, [serviceAreas]);

  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Customer Modal state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [custForm, setCustForm] = useState<{
    name: string;
    mobile: string;
    age: string;
    gender: CustomerGender;
    address: string;
  }>({
    name: '',
    mobile: '',
    age: '',
    gender: '',
    address: '',
  });
  const [custFormError, setCustFormError] = useState('');

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = useState<CustomerRecord | null>(null);

  // Wallet Adjustment Modal state
  const [walletCustomer, setWalletCustomer] = useState<CustomerRecord | null>(null);
  const [walletType, setWalletType] = useState<'credit' | 'debit'>('credit');
  const [walletAmount, setWalletAmount] = useState('');
  const [walletNote, setWalletNote] = useState('');

  // Family Profiles & Booking History Modal state
  const [profileCustomer, setProfileCustomer] = useState<CustomerRecord | null>(null);

  // 1-Click Create Booking for Customer Modal state
  const [bookingCustomer, setBookingCustomer] = useState<CustomerRecord | null>(null);
  const [bookingCategoryFilter, setBookingCategoryFilter] = useState<string>('all');
  const [bookingCart, setBookingCart] = useState<BookingServiceLine[]>([]);
  const [bookingDate, setBookingDate] = useState(getTodayISO());
  const [bookingSlot, setBookingSlot] = useState<string>(TIME_SLOTS[0].value);
  const [bookingAreaId, setBookingAreaId] = useState<string>(activeAreas[0]?.id || 'sultanganj-town');
  const [bookingAddress, setBookingAddress] = useState('');
  const [bookingPaymentMode, setBookingPaymentMode] = useState<PaymentMode>(
    'Cash / UPI on Visit'
  );
  const [bookingStaffId, setBookingStaffId] = useState('');
  const [bookingError, setBookingError] = useState('');

  // Compute live booking count & total spent (₹) per 10-digit mobile
  const customerStatsMap = useMemo(() => {
    const map = new Map<string, { count: number; totalSpent: number }>();
    for (const b of bookings) {
      const mobile = b.mobile.replace(/\D/g, '').slice(0, 10);
      const current = map.get(mobile) || { count: 0, totalSpent: 0 };
      current.count += 1;
      if (b.status !== 'Cancelled') {
        current.totalSpent += b.totalAmount;
      }
      map.set(mobile, current);
    }
    return map;
  }, [bookings]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    const digitsOnly = q.replace(/\D/g, '');
    return customers.filter((c) => {
      const nameMatch = c.name.toLowerCase().includes(q);
      const mobileMatch = digitsOnly
        ? c.mobile.includes(digitsOnly)
        : c.mobile.includes(q);
      const addressMatch = c.address.toLowerCase().includes(q);
      return nameMatch || mobileMatch || addressMatch;
    });
  }, [customers, searchQuery]);

  const totalDirectorySpent = useMemo(() => {
    let sum = 0;
    for (const c of customers) {
      sum += customerStatsMap.get(c.mobile.replace(/\D/g, '').slice(0, 10))?.totalSpent || 0;
    }
    return sum;
  }, [customers, customerStatsMap]);

  // Add / Edit Customer Modal Handlers
  const openAddCustomerModal = () => {
    setEditingCustomerId(null);
    setCustForm({
      name: '',
      mobile: '',
      age: '',
      gender: '',
      address: '',
    });
    setCustFormError('');
    setCustomerModalOpen(true);
  };

  const openEditCustomerModal = (customer: CustomerRecord) => {
    setEditingCustomerId(customer.id);
    setCustForm({
      name: customer.name,
      mobile: customer.mobile,
      age: customer.age || '',
      gender: customer.gender || '',
      address: customer.address,
    });
    setCustFormError('');
    setCustomerModalOpen(true);
  };

  const closeCustomerModal = () => {
    setCustomerModalOpen(false);
    setEditingCustomerId(null);
    setCustFormError('');
  };

  const handleCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMobile = custForm.mobile.replace(/\D/g, '');
    if (!custForm.name.trim()) {
      setCustFormError('Please enter customer full name.');
      return;
    }
    if (cleanMobile.length !== 10) {
      setCustFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!custForm.address.trim()) {
      setCustFormError('Please enter full address / landmark.');
      return;
    }

    if (editingCustomerId) {
      const existing = customers.find((c) => c.id === editingCustomerId);
      if (existing) {
        updateCustomer({
          ...existing,
          name: custForm.name.trim(),
          mobile: cleanMobile,
          age: custForm.age.trim() || undefined,
          gender: custForm.gender || undefined,
          address: custForm.address.trim(),
        });
      }
      closeCustomerModal();
      return;
    }

    const created = addCustomer({
      name: custForm.name.trim(),
      mobile: cleanMobile,
      age: custForm.age.trim() || undefined,
      gender: custForm.gender || undefined,
      address: custForm.address.trim(),
      pincode: '813213',
      source: 'Walk-in / Phone',
    });

    if (created) {
      closeCustomerModal();
    } else {
      setCustFormError('A customer with this 10-digit mobile number already exists.');
    }
  };

  // 1-Click Create Booking for Customer Modal Handlers
  const openCreateBookingModal = (customer: CustomerRecord) => {
    setBookingCustomer(customer);
    setBookingCategoryFilter('all');
    setBookingCart([]);
    setBookingDate(getTodayISO());
    setBookingSlot(TIME_SLOTS[0].value);
    setBookingAreaId(activeAreas[0]?.id || 'sultanganj-town');
    setBookingAddress(customer.address);
    setBookingPaymentMode('Cash / UPI on Visit');
    setBookingStaffId('');
    setBookingError('');
  };

  const openWalletModal = (customer: CustomerRecord) => {
    setWalletCustomer(customer);
    setWalletType('credit');
    setWalletAmount('');
    setWalletNote('');
  };

  const handleWalletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletCustomer) return;
    const amt = Math.round(Number(walletAmount) || 0);
    if (amt <= 0) return;
    adjustCustomerWallet(
      walletCustomer.mobile,
      walletType,
      amt,
      walletNote.trim() ||
        (walletType === 'credit' ? 'Admin cashback credit' : 'Admin wallet adjustment')
    );
    setWalletAmount('');
    setWalletNote('');
  };

  const closeCreateBookingModal = () => {
    setBookingCustomer(null);
    setBookingCart([]);
    setBookingError('');
  };

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const sortedCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => a.displayOrder - b.displayOrder || a.nameEn.localeCompare(b.nameEn)
      ),
    [categories]
  );

  const modalVisibleServices = useMemo(
    () =>
      bookingCategoryFilter === 'all'
        ? activeServices
        : activeServices.filter((s) => s.category === bookingCategoryFilter),
    [activeServices, bookingCategoryFilter]
  );

  const addServiceToBookingCart = (srv: ServiceItem) => {
    setBookingError('');
    setBookingCart((prev) => {
      const existing = prev.find((item) => item.serviceId === srv.id);
      if (existing) {
        return prev.map((item) =>
          item.serviceId === srv.id ? { ...item, quantity: item.quantity + 1 } : item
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
          priceLabel: srv.priceLabel,
          quantity: 1,
        },
      ];
    });
  };

  const updateBookingCartQty = (serviceId: string, delta: number) => {
    setBookingCart((prev) =>
      prev
        .map((item) =>
          item.serviceId === serviceId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const selectedArea =
    activeAreas.find((a) => a.id === bookingAreaId) || activeAreas[0];
  const bookingSubtotal = bookingCart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const bookingGrandTotal = bookingSubtotal + (selectedArea?.fee ?? 0);

  const handleConfirmAdminBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCustomer) return;
    if (bookingCart.length === 0) {
      setBookingError('Please select at least one service to create a booking.');
      return;
    }
    if (!bookingAddress.trim()) {
      setBookingError('Please confirm the visit address.');
      return;
    }

    createBooking({
      customerName: bookingCustomer.name,
      mobile: bookingCustomer.mobile,
      date: bookingDate,
      timeSlot: bookingSlot,
      address: bookingAddress.trim(),
      pincode: bookingCustomer.pincode || selectedArea.defaultPincode,
      serviceAreaLabel: selectedArea.labelEn,
      visitFee: selectedArea.fee,
      paymentMode: bookingPaymentMode,
      items: bookingCart,
      assignedStaffId: bookingStaffId || undefined,
    });

    closeCreateBookingModal();
    onBookingCreated?.();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteCustomer(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Customers Directory · ग्राहक प्रबंधन ({customers.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Registered portal &amp; walk-in/phone customers · Combined spend:{' '}
            <strong className="font-mono text-teal-800">{formatINR(totalDirectorySpent)}</strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or 10-digit mobile..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>

          <button
            type="button"
            onClick={openAddCustomerModal}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>+ Add New Customer · नया ग्राहक</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredCustomers.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            {searchQuery.trim()
              ? 'No customers match your search'
              : 'No customers registered yet'}
          </p>
          <p className="text-xs text-slate-500">
            {searchQuery.trim()
              ? 'Try searching with a different name or 10-digit mobile number.'
              : 'Click "+ Add New Customer" to register a walk-in or phone-call customer.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Customer Name · ग्राहक नाम</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Saved Address</th>
                    <th className="py-3 px-4 text-right">Bookings</th>
                    <th className="py-3 px-4 text-right">Spent (₹)</th>
                    <th className="py-3 px-4 text-right">Wallet (₹)</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm align-top">
                  {filteredCustomers.map((customer) => {
                    const cleanMobile = customer.mobile.replace(/\D/g, '').slice(0, 10);
                    const stats = customerStatsMap.get(cleanMobile) || {
                      count: 0,
                      totalSpent: 0,
                    };
                    const wallet = getWallet(cleanMobile);
                    const familyCount = getFamilyMembers(cleanMobile).length;

                    return (
                      <tr
                        key={customer.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">{customer.name}</p>
                            <button
                              type="button"
                              onClick={() => openCreateBookingModal(customer)}
                              className="inline-flex items-center gap-1 min-h-[26px] px-2 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <CalendarPlus className="w-3 h-3 shrink-0" />
                              <span>Book</span>
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {customer.age ? `${customer.age} yrs` : ''}
                            {customer.age && customer.gender ? ' · ' : ''}
                            {customer.gender || ''}
                            {(customer.age || customer.gender) ? ' · ' : ''}
                            <span className="text-slate-600">{customer.source}</span>
                            {familyCount > 0 ? ` · ${familyCount} Family` : ''}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <a
                            href={`tel:+91${customer.mobile}`}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-teal-800 hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span>+91 {customer.mobile}</span>
                          </a>
                        </td>

                        <td className="py-3.5 px-4 max-w-[230px]">
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {customer.address}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.count}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap">
                          {formatINR(stats.totalSpent)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openWalletModal(customer)}
                            className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 hover:underline tabular-nums cursor-pointer"
                            title="Adjust Customer Wallet Cashback"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            <span>{formatINR(wallet.balance)}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setProfileCustomer(customer)}
                              title="View Family Profiles & Booking History"
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5 text-teal-700" />
                              <span>History</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openWalletModal(customer)}
                              title="Adjust Wallet Balance"
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Wallet</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditCustomerModal(customer)}
                              aria-label={`Edit ${customer.name}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 hover:text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(customer)}
                              aria-label={`Delete ${customer.name}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredCustomers.map((customer) => {
              const cleanMobile = customer.mobile.replace(/\D/g, '').slice(0, 10);
              const stats = customerStatsMap.get(cleanMobile) || {
                count: 0,
                totalSpent: 0,
              };
              const wallet = getWallet(cleanMobile);
              const familyCount = getFamilyMembers(cleanMobile).length;

              return (
                <article
                  key={customer.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{customer.name}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {customer.age ? `${customer.age} yrs` : ''}
                        {customer.age && customer.gender ? ' · ' : ''}
                        {customer.gender || ''}
                        {(customer.age || customer.gender) ? ' · ' : ''}
                        <span>{customer.source}</span>
                        {familyCount > 0 ? ` · ${familyCount} Family` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-teal-800 tabular-nums">
                        {formatINR(stats.totalSpent)}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {stats.count} {stats.count === 1 ? 'Booking' : 'Bookings'} · Wallet{' '}
                        <strong className="font-mono text-emerald-700">
                          {formatINR(wallet.balance)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <a
                      href={`tel:+91${customer.mobile}`}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-teal-800 tabular-nums"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>+91 {customer.mobile}</span>
                    </a>
                    <p className="flex items-start gap-1.5 leading-snug">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{customer.address}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openCreateBookingModal(customer)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                        <span>Book</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openWalletModal(customer)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Wallet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProfileCustomer(customer)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5 text-teal-700" />
                        <span>History</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditCustomerModal(customer)}
                        aria-label={`Edit ${customer.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(customer)}
                        aria-label={`Delete ${customer.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-red-200 bg-red-50/60 text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* MODAL 1: ADD / EDIT CUSTOMER */}
      {customerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={closeCustomerModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-modal-title"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 id="customer-modal-title" className="text-base font-bold text-slate-900">
                  {editingCustomerId
                    ? 'Edit Customer · ग्राहक विवरण बदलें'
                    : 'Add New Customer · नया ग्राहक जोड़ें'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Register walk-in or phone-call customers for fast 1-click booking
                </p>
              </div>
              <button
                type="button"
                onClick={closeCustomerModal}
                aria-label="Close customer modal"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCustomerSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name · पूरा नाम *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={custForm.name}
                  onChange={(e) => {
                    setCustForm((f) => ({ ...f, name: e.target.value }));
                    setCustFormError('');
                  }}
                  placeholder="e.g. Rajesh Kumar Singh"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  10-Digit Mobile Number · मोबाइल नंबर *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  value={custForm.mobile}
                  onChange={(e) => {
                    setCustForm((f) => ({
                      ...f,
                      mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                    }));
                    setCustFormError('');
                  }}
                  placeholder="9835012345"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Age (Optional) · उम्र
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={custForm.age}
                    onChange={(e) => setCustForm((f) => ({ ...f, age: e.target.value }))}
                    placeholder="e.g. 42"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender (Optional) · लिंग
                  </label>
                  <select
                    value={custForm.gender}
                    onChange={(e) =>
                      setCustForm((f) => ({
                        ...f,
                        gender: e.target.value as CustomerGender,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    <option value="">Not specified</option>
                    <option value="Male">Male · पुरुष</option>
                    <option value="Female">Female · महिला</option>
                    <option value="Other">Other · अन्य</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Address &amp; Landmark · पूरा पता *
                </label>
                <textarea
                  rows={2}
                  required
                  value={custForm.address}
                  onChange={(e) => {
                    setCustForm((f) => ({ ...f, address: e.target.value }));
                    setCustFormError('');
                  }}
                  placeholder="House/Ward No., Road, Landmark, Sultanganj"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              {custFormError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {custFormError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeCustomerModal}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingCustomerId ? 'Save Changes' : 'Save Customer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: 1-CLICK CREATE BOOKING FOR CUSTOMER */}
      {bookingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-4"
          onClick={closeCreateBookingModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-booking-modal-title"
            className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3
                  id="admin-booking-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Create Booking for {bookingCustomer.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  +91 {bookingCustomer.mobile}
                  {bookingCustomer.age ? ` · ${bookingCustomer.age} yrs` : ''}
                  {bookingCustomer.gender ? ` · ${bookingCustomer.gender}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={closeCreateBookingModal}
                aria-label="Close booking modal"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmAdminBooking}
              className="flex-1 overflow-y-auto p-5 space-y-5"
            >
              {/* Service Selector */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    1. Select Services · सेवाएं चुनें
                  </label>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setBookingCategoryFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        bookingCategoryFilter === 'all'
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      All
                    </button>
                    {sortedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setBookingCategoryFilter(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          bookingCategoryFilter === cat.id
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {cat.icon} {cat.nameEn}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {modalVisibleServices.map((srv) => {
                    const qty =
                      bookingCart.find((i) => i.serviceId === srv.id)?.quantity ?? 0;
                    return (
                      <div
                        key={srv.id}
                        className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${
                          qty > 0
                            ? 'border-teal-600 bg-teal-50/50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {srv.nameEn}
                          </p>
                          <p className="font-mono text-xs text-teal-800 font-semibold tabular-nums">
                            {srv.price === 0 && srv.priceLabel
                              ? srv.priceLabel
                              : formatINR(srv.price)}
                          </p>
                        </div>

                        {qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => addServiceToBookingCart(srv)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center rounded-lg border border-teal-700 bg-white overflow-hidden shrink-0">
                            <button
                              type="button"
                              onClick={() => updateBookingCartQty(srv.id, -1)}
                              className="min-h-[32px] min-w-[30px] flex items-center justify-center text-teal-800 hover:bg-teal-50 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold text-teal-900 tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateBookingCartQty(srv.id, 1)}
                              className="min-h-[32px] min-w-[30px] flex items-center justify-center text-teal-800 hover:bg-teal-50 cursor-pointer"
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

              {/* Visit Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visit Date · तारीख
                  </label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Time Slot · समय स्लॉट
                  </label>
                  <select
                    value={bookingSlot}
                    onChange={(e) => setBookingSlot(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot.id} value={slot.value}>
                        {slot.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Area · क्षेत्र
                  </label>
                  <select
                    value={bookingAreaId}
                    onChange={(e) => setBookingAreaId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    {activeAreas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign Staff Now (Optional)
                  </label>
                  <select
                    value={bookingStaffId}
                    onChange={(e) => setBookingStaffId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    <option value="">Keep Pending (Assign Later)</option>
                    {staff.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode · भुगतान
                  </label>
                  <select
                    value={bookingPaymentMode}
                    onChange={(e) =>
                      setBookingPaymentMode(e.target.value as PaymentMode)
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  >
                    <option value="Cash / UPI on Visit">Cash / UPI on Visit</option>
                    <option value="Advance UPI">Advance UPI</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visit Address · पता *
                  </label>
                  <input
                    type="text"
                    required
                    value={bookingAddress}
                    onChange={(e) => setBookingAddress(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              {bookingError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {bookingError}
                </p>
              )}

              {/* Footer Summary & Submit */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="text-slate-500 block">
                    {bookingCart.reduce((s, i) => s + i.quantity, 0)} item(s)
                    {selectedArea.fee > 0 ? ` + ₹${selectedArea.fee} Visit Fee` : ''}
                  </span>
                  <span className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                    {formatINR(bookingGrandTotal)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeCreateBookingModal}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Confirm &amp; Create Booking</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CUSTOMER CONFIRMATION DIALOG */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-customer-title" className="text-base font-bold text-slate-900">
                  Are you sure you want to delete this customer?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  <strong className="text-slate-900">{deleteTarget.name}</strong> (+91{' '}
                  {deleteTarget.mobile}) will be permanently removed from the Customers Manager.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Yes, Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL 4: MANUAL WALLET CASHBACK ADJUSTMENT */}
      {walletCustomer && (() => {
        const wallet = getWallet(walletCustomer.mobile);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
            onClick={() => setWalletCustomer(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md max-h-[90vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Wallet Cashback · वॉलेट बैलेंस
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {walletCustomer.name} · <span className="font-mono">+91 {walletCustomer.mobile}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWalletCustomer(null)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      Current Cashback Balance
                    </p>
                    <p className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-0.5">
                      {formatINR(wallet.balance)}
                    </p>
                  </div>
                  <Wallet className="w-8 h-8 text-emerald-600 opacity-70" />
                </div>

                <form onSubmit={handleWalletSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setWalletType('credit')}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        walletType === 'credit'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      + Credit Cashback
                    </button>
                    <button
                      type="button"
                      onClick={() => setWalletType('debit')}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        walletType === 'debit'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      - Debit Balance
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={walletAmount}
                        onChange={(e) => setWalletAmount(e.target.value)}
                        placeholder="50"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Reason / Note
                      </label>
                      <input
                        type="text"
                        value={walletNote}
                        onChange={(e) => setWalletNote(e.target.value)}
                        placeholder="e.g. Referral bonus / Promo credit"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`w-full min-h-[42px] rounded-xl text-white text-xs font-bold cursor-pointer ${
                      walletType === 'credit'
                        ? 'bg-teal-700 hover:bg-teal-800'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {walletType === 'credit' ? 'Add Cashback to Wallet' : 'Deduct from Wallet'}
                  </button>
                </form>

                {/* Wallet Transaction Ledger */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Recent Wallet Transactions ({wallet.transactions.length})
                  </p>
                  {wallet.transactions.length === 0 ? (
                    <p className="text-xs text-slate-500">No wallet transactions yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                      {wallet.transactions.slice(0, 8).map((tx) => (
                        <div
                          key={tx.id}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs bg-white"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{tx.note}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {tx.bookingId} · {formatTimestamp(tx.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums shrink-0 ${
                              tx.type === 'credit' ? 'text-emerald-700' : 'text-red-700'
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
            </div>
          </div>
        );
      })()}

      {/* MODAL 5: FAMILY MEMBER PROFILES & BOOKING HISTORY */}
      {profileCustomer && (() => {
        const cleanMobile = profileCustomer.mobile.replace(/\D/g, '').slice(0, 10);
        const familyMembers = getFamilyMembers(cleanMobile);
        const customerBookings = bookings.filter(
          (b) => b.mobile.replace(/\D/g, '').slice(0, 10) === cleanMobile
        );
        const wallet = getWallet(cleanMobile);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
            onClick={() => setProfileCustomer(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {profileCustomer.name} — Profile &amp; History
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    +91 {profileCustomer.mobile} · Wallet: {formatINR(wallet.balance)} ·{' '}
                    {customerBookings.length} Bookings
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileCustomer(null)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Family Profiles */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-teal-700" />
                    <span>Saved Family Member Profiles ({familyMembers.length})</span>
                  </p>
                  {familyMembers.length === 0 ? (
                    <p className="text-xs text-slate-500 rounded-xl bg-slate-50 border border-slate-200 p-3">
                      No additional family members added by this customer yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {familyMembers.map((fm) => (
                        <div
                          key={fm.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                        >
                          <p className="font-bold text-slate-900">{fm.name}</p>
                          <p className="text-slate-600 mt-0.5">
                            {fm.relation}
                            {fm.age ? ` · ${fm.age} yrs` : ''}
                            {fm.gender ? ` · ${fm.gender}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Booking History */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-700" />
                    <span>Complete Booking History ({customerBookings.length})</span>
                  </p>
                  {customerBookings.length === 0 ? (
                    <p className="text-xs text-slate-500 rounded-xl bg-slate-50 border border-slate-200 p-3">
                      No bookings recorded for this customer yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                      {customerBookings.map((b) => (
                        <div
                          key={b.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-teal-800">{b.id}</span>
                              <span className="text-slate-500">
                                {formatDisplayDate(b.date)} · {b.timeSlot}
                              </span>
                              <span
                                className={`font-bold ${
                                  b.status === 'Completed'
                                    ? 'text-emerald-700'
                                    : b.status === 'Cancelled'
                                    ? 'text-red-700'
                                    : b.status === 'Assigned'
                                    ? 'text-teal-800'
                                    : 'text-amber-700'
                                }`}
                              >
                                {b.status}
                              </span>
                            </div>
                            <p className="text-slate-800 font-medium">
                              {b.items
                                .map((i) => (i.quantity > 1 ? `${i.nameEn} ×${i.quantity}` : i.nameEn))
                                .join(', ')}
                            </p>
                            {b.patientName && (
                              <p className="text-teal-800">
                                Patient: {b.patientName} ({b.patientRelation || 'Family'})
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                              {formatINR(b.totalAmount)}
                            </p>
                            <p className="text-[11px] text-slate-500">{b.paymentMode}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
