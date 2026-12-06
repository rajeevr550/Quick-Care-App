import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createInitialBookings,
  createInitialSmsLogs,
  createInitialWalletsByMobile,
  DEFAULT_SMS_CONFIG,
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_FAMILY_BY_MOBILE,
  INITIAL_PARTNER_REFERRAL_CODES,
  INITIAL_SERVICES,
  INITIAL_SHOPS,
  INITIAL_STAFF,
} from '../data/seedData';
import { calculateBookingProfit } from '../lib/profit';
import {
  createBookingCreatedSms,
  createReminderSms,
  createReportUploadedSms,
  createStaffAssignedSms,
  createStatusUpdateSms,
} from '../lib/smsEngine';
import { parseWhatsAppBookingMessage } from '../lib/whatsapp';
import {
  ADMIN_PIN,
  AppSettings,
  ApprovalStatus,
  BookingRecord,
  BookingServiceLine,
  BookingStatus,
  CategoryItem,
  CustomerGender,
  CustomerProfile,
  CustomerRecord,
  DEFAULT_APP_SETTINGS,
  DEFAULT_PROMO_CODES,
  DEFAULT_SERVICE_AREAS,
  DEFAULT_USER_PIN,
  FamilyMember,
  PartnerReferralCode,
  PaymentMode,
  PromoCodeConfig,
  REFERRAL_CASHBACK_AMOUNT,
  ServiceAreaConfig,
  ServiceItem,
  SettlementRecord,
  ShopPartner,
  SmsAutomationConfig,
  SmsNotification,
  STAFF_SPECIALTIES,
  StaffMember,
  ToastNotice,
  WalletAccount,
  generateCustomerReferralCode,
  isLabOrNursingStaff,
  isValidSixDigitPin,
  normalizeSixDigitPin,
} from '../types';

const KEYS = {
  categories: 'quickcare_categories_v1',
  customers: 'quickcare_customers_v1',
  services: 'quickcare_services_v1',
  staff: 'quickcare_staff_v1',
  shops: 'quickcare_shops_v1',
  bookings: 'quickcare_bookings_v1',
  smsLogs: 'quickcare_sms_v1',
  smsConfig: 'quickcare_sms_config_v1',
  settlements: 'quickcare_settlements_v1',
  familyByMobile: 'quickcare_family_v1',
  walletsByMobile: 'quickcare_wallets_v1',
  appSettings: 'quickcare_app_settings_v1',
  promoCodes: 'quickcare_promo_codes_v1',
  partnerReferralCodes: 'quickcare_partner_referrals_v1',
  serviceAreas: 'quickcare_service_areas_v1',
  customerProfile: 'quickcare_customer_session_v1',
  staffSessionId: 'quickcare_staff_session_v1',
  shopSessionId: 'quickcare_shop_session_v1',
  superAppSeedFlag: 'quickcare_superapp_seed_v1',
} as const;

function hasCompletedSuperAppSeed(): boolean {
  try {
    return window.localStorage.getItem(KEYS.superAppSeedFlag) === '1';
  } catch {
    return false;
  }
}

function markSuperAppSeedCompleted(): void {
  try {
    window.localStorage.setItem(KEYS.superAppSeedFlag, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function readStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    const parsed = JSON.parse(raw) as T;
    return parsed;
  } catch {
    return fallback();
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully
  }
}

function generateFourDigitOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface CreateBookingInput {
  customerName: string;
  mobile: string;
  date: string;
  timeSlot: string;
  address: string;
  pincode?: string;
  serviceAreaLabel?: string;
  visitFee?: number;
  isExpressUrgent?: boolean;
  expressFee?: number;
  couponCode?: string;
  discountAmount?: number;
  walletDiscount?: number;
  referralCode?: string;
  referralType?: 'customer' | 'partner';
  referrerCustomerMobile?: string;
  referrerCustomerName?: string;
  partnerReferralId?: string;
  partnerReferralName?: string;
  partnerCommissionPercent?: number;
  patientName?: string;
  patientRelation?: string;
  patientAge?: string;
  patientGender?: CustomerGender;
  paymentMode: PaymentMode;
  upiTransactionId?: string;
  items: BookingServiceLine[];
  prescriptionImage?: string;
  prescriptionName?: string;
  assignedStaffId?: string;
  partnerShopId?: string;
}

export type ReferralResolutionResult =
  | {
      ok: true;
      type: 'partner';
      code: string;
      partnerReferralId: string;
      partnerReferralName: string;
      partnerCommissionPercent: number;
      message: string;
    }
  | {
      ok: true;
      type: 'customer';
      code: string;
      referrerCustomerMobile: string;
      referrerCustomerName: string;
      rewardAmount: number;
      message: string;
    }
  | {
      ok: false;
      error: string;
    };

export interface RegisterStaffInput {
  name: string;
  phone: string;
  specialty?: string;
  specialties?: string[];
  area: string;
  pincode: string;
  pin: string;
}

export interface RegisterShopInput {
  shopName: string;
  ownerName: string;
  mobile: string;
  categoryId: string;
  address: string;
  pincode?: string;
  pin: string;
}

interface QuickCareContextValue {
  categories: CategoryItem[];
  customers: CustomerRecord[];
  services: ServiceItem[];
  staff: StaffMember[];
  shops: ShopPartner[];
  bookings: BookingRecord[];
  settlements: SettlementRecord[];
  smsLogs: SmsNotification[];
  smsConfig: SmsAutomationConfig;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, detail?: string, tone?: ToastNotice['tone']) => void;

  // Bookings
  createBooking: (input: CreateBookingInput) => BookingRecord;
  importBookingFromWhatsApp: (rawMessage: string) => {
    ok: boolean;
    booking?: BookingRecord;
    source?: 'sync_code' | 'text_fallback';
    customerAdded?: boolean;
    error?: string;
  };
  updateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  assignBookingStaff: (bookingId: string, staffId: string) => void;
  assignBookingShop: (bookingId: string, shopId: string) => void;
  attachBookingReport: (bookingId: string, reportUrl: string, reportName: string) => void;
  sendBookingReminder: (bookingId: string) => number;
  sendBulkUpcomingReminders: () => number;

  // Weekly Vendor Settlements
  settleStaffPayouts: (staffId: string, note?: string) => void;
  settleShopPayouts: (shopId: string, note?: string) => void;

  // Categories CRUD
  addCategory: (category: Omit<CategoryItem, 'id'>) => CategoryItem;
  updateCategory: (category: CategoryItem) => void;
  deleteCategory: (categoryId: string) => boolean;

  // Customers CRUD
  addCustomer: (customer: Omit<CustomerRecord, 'id' | 'createdAt'>) => CustomerRecord | null;
  updateCustomer: (customer: CustomerRecord) => void;
  deleteCustomer: (customerId: string) => void;

  // Services CRUD
  addService: (service: Omit<ServiceItem, 'id'>) => void;
  updateService: (service: ServiceItem) => void;
  deleteService: (serviceId: string) => void;

  // Staff CRUD & Portal Actions
  addStaff: (member: Omit<StaffMember, 'id'>) => void;
  updateStaff: (member: StaffMember) => void;
  updateStaffDetails: (
    staffId: string,
    patch: Partial<
      Pick<StaffMember, 'name' | 'phone' | 'area' | 'pincode' | 'pin' | 'specialties' | 'specialty'>
    >
  ) => void;
  deleteStaff: (staffId: string) => void;
  activeStaff: StaffMember | null;
  registerStaff: (input: RegisterStaffInput) => { ok: boolean; error?: string };
  loginStaff: (phone: string, pin: string) => { ok: boolean; error?: string };
  logoutStaff: () => void;
  toggleStaffDuty: (staffId: string) => void;
  startStaffJob: (bookingId: string) => void;
  markStaffOnTheWay: (bookingId: string) => void;
  verifyOtpAndStartJob: (bookingId: string, otpInput: string) => { ok: boolean; error?: string };
  uploadJobProofPhoto: (bookingId: string, photoDataUrl: string, photoName: string) => void;
  uploadJobBeforePhoto: (bookingId: string, photoDataUrl: string, photoName: string) => void;
  uploadJobAfterPhoto: (bookingId: string, photoDataUrl: string, photoName: string) => void;
  toggleSampleDroppedAtLab: (bookingId: string) => void;
  completeStaffJobAfterProof: (
    bookingId: string,
    isLabJob: boolean
  ) => { ok: boolean; error?: string };
  completeStaffJobWithOtp: (
    bookingId: string,
    otpInput: string
  ) => { ok: boolean; error?: string };
  addBookingAddOn: (bookingId: string, itemName: string, price: number) => void;
  removeBookingAddOn: (bookingId: string, serviceId: string) => void;

  // Customer Family Profiles, Wallet Cashback & Ratings
  getFamilyMembers: (mobile: string) => FamilyMember[];
  addFamilyMember: (mobile: string, member: Omit<FamilyMember, 'id'>) => void;
  deleteFamilyMember: (mobile: string, memberId: string) => void;
  getWallet: (mobile: string) => WalletAccount;
  adjustCustomerWallet: (
    mobile: string,
    type: 'credit' | 'debit',
    amount: number,
    note: string
  ) => void;
  submitBookingRating: (bookingId: string, rating: number, review: string) => void;

  // Shop / Partner Actions
  activeShop: ShopPartner | null;
  registerShop: (input: RegisterShopInput) => { ok: boolean; error?: string };
  loginShop: (mobile: string, pin: string) => { ok: boolean; error?: string };
  logoutShop: () => void;
  updateShopDetails: (
    shopId: string,
    patch: Partial<
      Pick<
        ShopPartner,
        'shopName' | 'ownerName' | 'mobile' | 'address' | 'pincode' | 'pin' | 'commissionPercent'
      >
    >
  ) => void;
  deleteShop: (shopId: string) => void;
  submitPartnerService: (
    shopId: string,
    service: Omit<ServiceItem, 'id' | 'active' | 'partnerShopId' | 'partnerShopName' | 'approvalStatus'>
  ) => void;

  // Admin Approvals
  setStaffApprovalStatus: (staffId: string, status: ApprovalStatus) => void;
  setShopApprovalStatus: (shopId: string, status: ApprovalStatus) => void;
  reviewPartnerService: (serviceId: string, decision: 'Approved' | 'Rejected') => void;

  // Global App Settings, Promo Codes, Partner Referral Codes & Serviceable Areas
  appSettings: AppSettings;
  updateAppSettings: (patch: Partial<AppSettings>) => void;
  promoCodes: PromoCodeConfig[];
  addPromoCode: (promo: PromoCodeConfig) => { ok: boolean; error?: string };
  togglePromoCodeActive: (code: string) => void;
  deletePromoCode: (code: string) => void;
  partnerReferralCodes: PartnerReferralCode[];
  addPartnerReferralCode: (
    partner: Omit<PartnerReferralCode, 'id' | 'createdAt'>
  ) => { ok: boolean; error?: string };
  updatePartnerReferralCode: (partner: PartnerReferralCode) => void;
  togglePartnerReferralCodeActive: (partnerId: string) => void;
  deletePartnerReferralCode: (partnerId: string) => void;
  settlePartnerReferralCommission: (partnerReferralId: string) => void;
  resolveReferralCode: (rawCode: string, customerMobile: string) => ReferralResolutionResult;
  serviceAreas: ServiceAreaConfig[];
  addServiceArea: (area: Omit<ServiceAreaConfig, 'id'>) => void;
  updateServiceArea: (area: ServiceAreaConfig) => void;
  toggleServiceAreaActive: (areaId: string) => void;
  deleteServiceArea: (areaId: string) => void;

  // SMS Config
  updateSmsConfig: (patch: Partial<SmsAutomationConfig>) => void;

  // Customer Login & Profile
  customerProfile: CustomerProfile | null;
  authenticateCustomerWithPin: (
    mobile: string,
    pin: string
  ) => { ok: boolean; isNewCustomer?: boolean; error?: string };
  loginCustomerWithPin: (
    mobile: string,
    pin: string
  ) => { ok: boolean; notRegistered?: boolean; error?: string };
  signupCustomerWithPin: (
    mobile: string,
    pin: string,
    referralCode?: string
  ) => { ok: boolean; alreadyExists?: boolean; error?: string };
  registerCustomer: (input: {
    name: string;
    mobile: string;
    pin?: string;
    age?: string;
    gender?: CustomerGender;
    address: string;
    pincode: string;
    serviceAreaId: string;
  }) => { ok: boolean; alreadyExists?: boolean; error?: string };
  loginCustomer: (profile: Omit<CustomerProfile, 'loggedInAt'>) => void;
  updateCustomerProfile: (patch: Partial<Omit<CustomerProfile, 'loggedInAt'>>) => void;
  logoutCustomer: () => void;
}

const QuickCareContext = createContext<QuickCareContextValue | null>(null);

export const QuickCareProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<CategoryItem[]>(() => {
    const loaded = readStorage(KEYS.categories, () => INITIAL_CATEGORIES);
    if (!Array.isArray(loaded) || loaded.length === 0) return INITIAL_CATEGORIES;
    if (hasCompletedSuperAppSeed()) {
      return [...loaded].sort((a, b) => a.displayOrder - b.displayOrder);
    }
    const existingIds = new Set(loaded.map((c) => c.id));
    const merged = loaded.map((c) =>
      c.id === 'home' && c.nameEn === 'Home & Repair'
        ? {
            ...c,
            nameEn: 'Home Repair & Electrician',
            nameHi: 'इलेक्ट्रिशियन व रिपेयर',
          }
        : c
    );
    for (const seedCat of INITIAL_CATEGORIES) {
      if (!existingIds.has(seedCat.id)) {
        merged.push(seedCat);
      }
    }
    return merged.sort((a, b) => a.displayOrder - b.displayOrder);
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    const loaded = readStorage(KEYS.customers, () => INITIAL_CUSTOMERS);
    return loaded.map((c) => ({
      ...c,
      pin: normalizeSixDigitPin(c.pin, DEFAULT_USER_PIN),
      referralCode: c.referralCode || generateCustomerReferralCode(c.name || 'USER', c.mobile),
    }));
  });
  const [services, setServices] = useState<ServiceItem[]>(() => {
    const loaded = readStorage(KEYS.services, () => INITIAL_SERVICES);
    const alreadySeeded = hasCompletedSuperAppSeed();
    const normalized = loaded.map((srv) => {
      const seedMatch = INITIAL_SERVICES.find((s) => s.id === srv.id);
      const nextBaseCost =
        typeof srv.baseCost === 'number'
          ? srv.baseCost
          : seedMatch
          ? seedMatch.baseCost
          : Math.round(srv.price * 0.55);
      const nextCategory =
        !alreadySeeded &&
        (srv.id === 'srv-ac' || srv.id === 'srv-ro') &&
        srv.category === 'home'
          ? 'appliances'
          : srv.category;
      return {
        ...srv,
        category: nextCategory,
        baseCost: nextBaseCost,
      };
    });
    if (alreadySeeded) return normalized;
    const existingIds = new Set(normalized.map((s) => s.id));
    for (const seedSrv of INITIAL_SERVICES) {
      if (!existingIds.has(seedSrv.id)) {
        normalized.push(seedSrv);
      }
    }
    markSuperAppSeedCompleted();
    return normalized;
  });
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    const loaded = readStorage(KEYS.staff, () => INITIAL_STAFF);
    return loaded.map((m) => {
      const fallbackSkill =
        m.role === 'Phlebotomist' ? STAFF_SPECIALTIES[0] : STAFF_SPECIALTIES[2];
      const normalizedSkills =
        m.specialties && m.specialties.length > 0
          ? m.specialties
          : m.specialty
          ? m.specialty
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [fallbackSkill];
      return {
        ...m,
        pin: normalizeSixDigitPin(m.pin, DEFAULT_USER_PIN),
        approvalStatus: m.approvalStatus || (m.active ? 'Approved' : 'Pending Approval'),
        isOnline: typeof m.isOnline === 'boolean' ? m.isOnline : m.active,
        specialties: normalizedSkills,
        specialty: normalizedSkills.join(', '),
      };
    });
  });
  const [shops, setShops] = useState<ShopPartner[]>(() => {
    const loaded = readStorage(KEYS.shops, () => INITIAL_SHOPS);
    return loaded.map((s) => ({
      ...s,
      pin: normalizeSixDigitPin(s.pin, DEFAULT_USER_PIN),
    }));
  });
  const [bookings, setBookings] = useState<BookingRecord[]>(() => {
    const loaded = readStorage(KEYS.bookings, () => createInitialBookings());
    return loaded.map((b, idx) => ({
      ...b,
      serviceOtp: b.serviceOtp || String(4100 + ((idx * 137) % 5800)),
    }));
  });
  const [settlements, setSettlements] = useState<SettlementRecord[]>(() =>
    readStorage(KEYS.settlements, () => [])
  );
  const [smsLogs, setSmsLogs] = useState<SmsNotification[]>(() =>
    readStorage(KEYS.smsLogs, () => createInitialSmsLogs())
  );
  const [smsConfig, setSmsConfig] = useState<SmsAutomationConfig>(() =>
    readStorage(KEYS.smsConfig, () => DEFAULT_SMS_CONFIG)
  );
  const [familyByMobile, setFamilyByMobile] = useState<Record<string, FamilyMember[]>>(() =>
    readStorage(KEYS.familyByMobile, () => INITIAL_FAMILY_BY_MOBILE)
  );
  const [walletsByMobile, setWalletsByMobile] = useState<Record<string, WalletAccount>>(() =>
    readStorage(KEYS.walletsByMobile, () => createInitialWalletsByMobile())
  );
  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    const merged = {
      ...DEFAULT_APP_SETTINGS,
      ...readStorage<Partial<AppSettings>>(KEYS.appSettings, () => DEFAULT_APP_SETTINGS),
    };
    return {
      ...merged,
      adminPin: normalizeSixDigitPin(merged.adminPin, ADMIN_PIN),
    };
  });
  const [promoCodes, setPromoCodes] = useState<PromoCodeConfig[]>(() => {
    const loaded = readStorage(KEYS.promoCodes, () => DEFAULT_PROMO_CODES);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_PROMO_CODES;
  });
  const [partnerReferralCodes, setPartnerReferralCodes] = useState<PartnerReferralCode[]>(() => {
    const loaded = readStorage(KEYS.partnerReferralCodes, () => INITIAL_PARTNER_REFERRAL_CODES);
    return Array.isArray(loaded) ? loaded : INITIAL_PARTNER_REFERRAL_CODES;
  });
  const [serviceAreas, setServiceAreas] = useState<ServiceAreaConfig[]>(() => {
    const loaded = readStorage(KEYS.serviceAreas, () => DEFAULT_SERVICE_AREAS);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_SERVICE_AREAS;
  });
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(() => {
    const loaded = readStorage<CustomerProfile | null>(KEYS.customerProfile, () => null);
    if (!loaded) return null;
    return {
      ...loaded,
      referralCode:
        loaded.referralCode || generateCustomerReferralCode(loaded.name, loaded.mobile),
    };
  });
  const [staffSessionId, setStaffSessionId] = useState<string | null>(() =>
    readStorage(KEYS.staffSessionId, () => null)
  );
  const [shopSessionId, setShopSessionId] = useState<string | null>(() =>
    readStorage(KEYS.shopSessionId, () => null)
  );
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  useEffect(() => writeStorage(KEYS.categories, categories), [categories]);
  useEffect(() => writeStorage(KEYS.customers, customers), [customers]);
  useEffect(() => writeStorage(KEYS.services, services), [services]);
  useEffect(() => writeStorage(KEYS.staff, staff), [staff]);
  useEffect(() => writeStorage(KEYS.shops, shops), [shops]);
  useEffect(() => writeStorage(KEYS.bookings, bookings), [bookings]);
  useEffect(() => writeStorage(KEYS.settlements, settlements), [settlements]);
  useEffect(() => writeStorage(KEYS.smsLogs, smsLogs), [smsLogs]);
  useEffect(() => writeStorage(KEYS.smsConfig, smsConfig), [smsConfig]);
  useEffect(() => writeStorage(KEYS.familyByMobile, familyByMobile), [familyByMobile]);
  useEffect(() => writeStorage(KEYS.walletsByMobile, walletsByMobile), [walletsByMobile]);
  useEffect(() => writeStorage(KEYS.appSettings, appSettings), [appSettings]);
  useEffect(() => writeStorage(KEYS.promoCodes, promoCodes), [promoCodes]);
  useEffect(
    () => writeStorage(KEYS.partnerReferralCodes, partnerReferralCodes),
    [partnerReferralCodes]
  );
  useEffect(() => writeStorage(KEYS.serviceAreas, serviceAreas), [serviceAreas]);
  useEffect(() => {
    try {
      if (customerProfile) {
        window.localStorage.setItem(KEYS.customerProfile, JSON.stringify(customerProfile));
      } else {
        window.localStorage.removeItem(KEYS.customerProfile);
      }
    } catch {
      // Ignore storage errors
    }
  }, [customerProfile]);
  useEffect(() => {
    try {
      if (staffSessionId) {
        window.localStorage.setItem(KEYS.staffSessionId, JSON.stringify(staffSessionId));
      } else {
        window.localStorage.removeItem(KEYS.staffSessionId);
      }
    } catch {
      // Ignore
    }
  }, [staffSessionId]);
  useEffect(() => {
    try {
      if (shopSessionId) {
        window.localStorage.setItem(KEYS.shopSessionId, JSON.stringify(shopSessionId));
      } else {
        window.localStorage.removeItem(KEYS.shopSessionId);
      }
    } catch {
      // Ignore
    }
  }, [shopSessionId]);

  const activeStaff =
    staff.find((s) => s.id === staffSessionId && s.approvalStatus === 'Approved') || null;
  const activeShop =
    shops.find((s) => s.id === shopSessionId && s.approvalStatus === 'Approved') || null;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, detail?: string, tone: ToastNotice['tone'] = 'teal') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, title, detail, tone }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const appendSms = useCallback(
    (entries: SmsNotification[], toastTitle?: string) => {
      if (entries.length === 0) return;
      setSmsLogs((prev) => [...entries, ...prev].slice(0, 150));
      if (toastTitle) {
        const recipients = entries
          .map((e) => `${e.recipientType}: ${e.recipientName}`)
          .join(' & ');
        pushToast(toastTitle, `Automated SMS sent to ${recipients}`, 'teal');
      }
    },
    [pushToast]
  );

  const createBooking = useCallback(
    (input: CreateBookingInput): BookingRecord => {
      const maxNum = bookings.reduce((acc, b) => {
        const match = b.id.match(/^QC-(\d+)$/);
        const num = match ? parseInt(match[1], 10) : 1000;
        return Math.max(acc, num);
      }, 1000);

      const newId = `QC-${maxNum + 1}`;
      const now = new Date().toISOString();
      const cleanMobile = input.mobile.replace(/\D/g, '').slice(0, 10);
      const subtotalAmount = input.items.reduce(
        (sum, line) => sum + line.price * line.quantity,
        0
      );
      const visitFee = input.visitFee ?? 0;
      const isExpressUrgent = Boolean(input.isExpressUrgent);
      const expressFee = isExpressUrgent
        ? input.expressFee ?? appSettings.expressVisitFee
        : 0;
      const discountAmount = input.discountAmount ?? 0;
      const preWalletPayable = Math.max(0, subtotalAmount + visitFee + expressFee - discountAmount);
      const availableWallet = walletsByMobile[cleanMobile]?.balance ?? 0;
      const appliedWallet = Math.min(
        Math.max(0, input.walletDiscount ?? 0),
        availableWallet,
        preWalletPayable
      );
      const totalAmount = Math.max(0, preWalletPayable - appliedWallet);
      const hasQuoteItem = input.items.some((line) => line.price === 0);

      const itemsWithCost = input.items.map((line) => ({
        ...line,
        baseCost:
          typeof line.baseCost === 'number'
            ? line.baseCost
            : services.find((s) => s.id === line.serviceId)?.baseCost ?? 0,
      }));

      const assignedMember = input.assignedStaffId
        ? staff.find((s) => s.id === input.assignedStaffId)
        : undefined;

      const record: BookingRecord = {
        id: newId,
        customerName: input.customerName.trim(),
        mobile: cleanMobile,
        date: input.date,
        timeSlot: input.timeSlot,
        address: input.address.trim(),
        pincode: input.pincode?.trim() || '813213',
        serviceAreaLabel: input.serviceAreaLabel || 'Sultanganj Town (Free Visit)',
        visitFee,
        isExpressUrgent: isExpressUrgent || undefined,
        expressFee: expressFee > 0 ? expressFee : undefined,
        couponCode: input.couponCode || undefined,
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        walletDiscount: appliedWallet > 0 ? appliedWallet : undefined,
        referralCode: input.referralCode?.trim().toUpperCase() || undefined,
        referralType: input.referralType,
        referrerCustomerMobile: input.referrerCustomerMobile,
        referrerCustomerName: input.referrerCustomerName,
        partnerReferralId: input.partnerReferralId,
        partnerReferralName: input.partnerReferralName,
        partnerCommissionPercent: input.partnerCommissionPercent,
        subtotalAmount,
        patientName: input.patientName?.trim() || undefined,
        patientRelation: input.patientRelation?.trim() || undefined,
        patientAge: input.patientAge?.trim() || undefined,
        patientGender: input.patientGender || undefined,
        paymentMode: input.paymentMode,
        upiTransactionId: input.upiTransactionId?.trim() || undefined,
        serviceOtp: generateFourDigitOtp(),
        items: itemsWithCost,
        totalAmount,
        hasQuoteItem,
        prescriptionImage: input.prescriptionImage,
        prescriptionName: input.prescriptionName,
        status: assignedMember ? 'Assigned' : 'Pending',
        assignedStaffId: assignedMember?.id,
        partnerShopId: input.partnerShopId,
        createdAt: now,
        updatedAt: now,
      };

      setBookings((prev) => [record, ...prev]);

      // Deduct redeemed wallet cashback if applied
      if (appliedWallet > 0) {
        setWalletsByMobile((prev) => {
          const current = prev[cleanMobile] || { balance: 0, transactions: [] };
          const nextBalance = Math.max(0, current.balance - appliedWallet);
          return {
            ...prev,
            [cleanMobile]: {
              balance: nextBalance,
              transactions: [
                {
                  id: `wtx-${Date.now()}`,
                  type: 'debit' as const,
                  amount: appliedWallet,
                  bookingId: newId,
                  note: `Redeemed on booking ${newId}`,
                  createdAt: now,
                },
                ...current.transactions,
              ].slice(0, 30),
            },
          };
        });
      }

      // Automatically register customer in directory if not already saved
      setCustomers((prev) => {
        const exists = prev.some((c) => c.mobile.replace(/\D/g, '') === record.mobile);
        if (exists) return prev;
        return [
          {
            id: `cust-${Date.now()}`,
            name: record.customerName,
            mobile: record.mobile,
            referralCode: generateCustomerReferralCode(record.customerName, record.mobile),
            address: record.address,
            pincode: record.pincode,
            source: 'Portal',
            createdAt: now,
          },
          ...prev,
        ];
      });

      const createdSms = createBookingCreatedSms(record, smsConfig);
      const assignedSms = assignedMember
        ? createStaffAssignedSms(record, assignedMember, smsConfig)
        : [];
      appendSms([...assignedSms, ...createdSms], `Booking ${newId} Saved`);

      return record;
    },
    [bookings, services, staff, smsConfig, walletsByMobile, appendSms]
  );

  const importBookingFromWhatsApp = useCallback(
    (rawMessage: string) => {
      const parsed = parseWhatsAppBookingMessage(rawMessage, services);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }

      const data = parsed.data;
      const isDuplicate = bookings.some(
        (b) => b.id.trim().toUpperCase() === data.id.trim().toUpperCase()
      );
      if (isDuplicate) {
        return {
          ok: false,
          error: `Booking ${data.id} already exists in Admin Panel. Duplicate import blocked.`,
        };
      }

      const now = new Date().toISOString();
      const itemsWithCost = data.items.map((line) => ({
        ...line,
        baseCost:
          typeof line.baseCost === 'number'
            ? line.baseCost
            : services.find((s) => s.id === line.serviceId)?.baseCost ?? 0,
      }));

      // Resolve referral attribution if a referral code was encoded in the WhatsApp booking
      let referralType: 'customer' | 'partner' | undefined;
      let referrerCustomerMobile: string | undefined;
      let referrerCustomerName: string | undefined;
      let partnerReferralId: string | undefined;
      let partnerReferralName: string | undefined;
      let partnerCommissionPercent: number | undefined;

      if (data.referralCode) {
        const cleanCode = data.referralCode.trim().toUpperCase();
        const partnerMatch = partnerReferralCodes.find(
          (p) => p.active && p.code.trim().toUpperCase() === cleanCode
        );
        if (partnerMatch) {
          referralType = 'partner';
          partnerReferralId = partnerMatch.id;
          partnerReferralName = partnerMatch.partnerName;
          partnerCommissionPercent = partnerMatch.commissionPercent;
        } else {
          const customerMatch = customers.find(
            (c) =>
              c.referralCode &&
              c.referralCode.trim().toUpperCase() === cleanCode &&
              c.mobile.replace(/\D/g, '') !== data.mobile
          );
          if (customerMatch) {
            referralType = 'customer';
            referrerCustomerMobile = customerMatch.mobile.replace(/\D/g, '').slice(0, 10);
            referrerCustomerName = customerMatch.name;
          }
        }
      }

      const record: BookingRecord = {
        id: data.id,
        customerName: data.customerName,
        mobile: data.mobile,
        date: data.date,
        timeSlot: data.timeSlot,
        address: data.address,
        pincode: data.pincode,
        serviceAreaLabel: data.serviceAreaLabel,
        visitFee: data.visitFee,
        isExpressUrgent: data.isExpressUrgent || undefined,
        expressFee: data.expressFee > 0 ? data.expressFee : undefined,
        couponCode: data.couponCode,
        discountAmount: data.discountAmount > 0 ? data.discountAmount : undefined,
        walletDiscount: data.walletDiscount > 0 ? data.walletDiscount : undefined,
        referralCode: data.referralCode,
        referralType,
        referrerCustomerMobile,
        referrerCustomerName,
        partnerReferralId,
        partnerReferralName,
        partnerCommissionPercent,
        subtotalAmount: data.subtotalAmount,
        patientName: data.patientName,
        patientRelation: data.patientRelation,
        patientAge: data.patientAge,
        paymentMode: data.paymentMode,
        upiTransactionId: data.upiTransactionId,
        serviceOtp: data.serviceOtp,
        items: itemsWithCost,
        totalAmount: data.totalAmount,
        hasQuoteItem: data.hasQuoteItem,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      };

      setBookings((prev) => [record, ...prev]);

      const alreadyHasCustomer = customers.some(
        (c) => c.mobile.replace(/\D/g, '').slice(0, 10) === record.mobile
      );

      setCustomers((prev) => {
        const existingIdx = prev.findIndex(
          (c) => c.mobile.replace(/\D/g, '').slice(0, 10) === record.mobile
        );
        if (existingIdx !== -1) {
          const existing = prev[existingIdx];
          if (existing.address && existing.name && !existing.name.startsWith('Customer ')) {
            return prev;
          }
          const updated = [...prev];
          updated[existingIdx] = {
            ...existing,
            name:
              existing.name && !existing.name.startsWith('Customer ')
                ? existing.name
                : record.customerName,
            address: existing.address || record.address,
            pincode: existing.pincode || record.pincode,
          };
          return updated;
        }
        return [
          {
            id: `cust-${Date.now()}`,
            name: record.customerName,
            mobile: record.mobile,
            pin: DEFAULT_USER_PIN,
            referralCode: generateCustomerReferralCode(record.customerName, record.mobile),
            address: record.address,
            pincode: record.pincode,
            source: 'Portal',
            createdAt: now,
          },
          ...prev,
        ];
      });

      pushToast(
        `Booking ${record.id} Imported from WhatsApp`,
        `${record.customerName} (+91 ${record.mobile}) · ₹${record.totalAmount.toLocaleString('en-IN')}${
          alreadyHasCustomer ? '' : ' · New customer saved'
        }`,
        'teal'
      );

      return {
        ok: true,
        booking: record,
        source: parsed.source,
        customerAdded: !alreadyHasCustomer,
      };
    },
    [bookings, services, customers, partnerReferralCodes, pushToast]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target || target.status === status) return;

      const now = new Date().toISOString();
      const cleanMobile = target.mobile.replace(/\D/g, '').slice(0, 10);
      const shouldCreditCashback = status === 'Completed' && !target.cashbackCredited;

      const referralBonusAmt = Math.max(
        0,
        Number(appSettings.referralCashbackAmount ?? REFERRAL_CASHBACK_AMOUNT) || 0
      );
      const alreadyReceivedReferralBonus = bookings.some(
        (b) =>
          b.id !== target.id &&
          b.mobile.replace(/\D/g, '').slice(0, 10) === cleanMobile &&
          b.referralRewardCredited
      );
      const referrerMobile = target.referrerCustomerMobile?.replace(/\D/g, '').slice(0, 10) || '';
      const shouldCreditReferral =
        status === 'Completed' &&
        target.referralType === 'customer' &&
        !target.referralRewardCredited &&
        !alreadyReceivedReferralBonus &&
        referrerMobile.length === 10 &&
        referrerMobile !== cleanMobile &&
        referralBonusAmt > 0;

      const updated: BookingRecord = {
        ...target,
        status,
        staffJobStage:
          status === 'Completed' ? ('completed' as const) : target.staffJobStage,
        cashbackCredited: shouldCreditCashback ? true : target.cashbackCredited,
        referralRewardCredited: shouldCreditReferral ? true : target.referralRewardCredited,
        updatedAt: now,
      };

      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));

      const cashbackAmt = Math.max(0, Number(appSettings.orderCashbackAmount) || 0);
      if ((shouldCreditCashback && cashbackAmt > 0) || shouldCreditReferral) {
        setWalletsByMobile((prev) => {
          const next = { ...prev };

          if (shouldCreditCashback && cashbackAmt > 0 && cleanMobile.length === 10) {
            const current = next[cleanMobile] || { balance: 0, transactions: [] };
            next[cleanMobile] = {
              balance: current.balance + cashbackAmt,
              transactions: [
                {
                  id: `wtx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  type: 'credit' as const,
                  amount: cashbackAmt,
                  bookingId: target.id,
                  note: `Completed booking cashback (+₹${cashbackAmt})`,
                  createdAt: now,
                },
                ...current.transactions,
              ].slice(0, 40),
            };
          }

          if (shouldCreditReferral && cleanMobile.length === 10) {
            // Credit New Customer Wallet (+₹50)
            const custCurr = next[cleanMobile] || { balance: 0, transactions: [] };
            next[cleanMobile] = {
              balance: custCurr.balance + referralBonusAmt,
              transactions: [
                {
                  id: `wtx-ref-c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  type: 'credit' as const,
                  amount: referralBonusAmt,
                  bookingId: target.id,
                  note: `Referral welcome bonus (+₹${referralBonusAmt}) · Code ${target.referralCode}`,
                  createdAt: now,
                },
                ...custCurr.transactions,
              ].slice(0, 40),
            };

            // Credit Referrer Wallet (+₹50)
            const refCurr = next[referrerMobile] || { balance: 0, transactions: [] };
            next[referrerMobile] = {
              balance: refCurr.balance + referralBonusAmt,
              transactions: [
                {
                  id: `wtx-ref-r-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  type: 'credit' as const,
                  amount: referralBonusAmt,
                  bookingId: target.id,
                  note: `Refer & Earn reward (+₹${referralBonusAmt}) · ${target.customerName}'s 1st order`,
                  createdAt: now,
                },
                ...refCurr.transactions,
              ].slice(0, 40),
            };
          }

          return next;
        });
      }

      const assignedStaff = staff.find((s) => s.id === updated.assignedStaffId);
      const generated = createStatusUpdateSms(updated, status, assignedStaff, smsConfig);
      if (shouldCreditReferral) {
        if (generated.length > 0) {
          setSmsLogs((prev) => [...generated, ...prev].slice(0, 150));
        }
        pushToast(
          `Completed · ₹${referralBonusAmt} Referral Bonus Credited!`,
          `Credited ₹${referralBonusAmt} each to ${target.customerName} & ${
            target.referrerCustomerName || 'Referrer'
          }`,
          'teal'
        );
      } else if (shouldCreditCashback && cashbackAmt > 0) {
        if (generated.length > 0) {
          setSmsLogs((prev) => [...generated, ...prev].slice(0, 150));
        }
        pushToast(
          `Completed · ₹${cashbackAmt} Cashback Credited`,
          `Added ₹${cashbackAmt} to ${target.customerName}'s My Wallet`,
          'teal'
        );
      } else if (generated.length > 0) {
        appendSms(generated, `Status updated to ${status}`);
      } else {
        pushToast(`Booking ${bookingId} updated`, `Status changed to ${status}`, 'slate');
      }
    },
    [
      bookings,
      staff,
      smsConfig,
      appSettings.orderCashbackAmount,
      appSettings.referralCashbackAmount,
      appendSms,
      pushToast,
    ]
  );

  const assignBookingStaff = useCallback(
    (bookingId: string, staffId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      const selectedStaff = staff.find((s) => s.id === staffId);
      const nextStatus: BookingStatus =
        staffId && target.status === 'Pending' ? 'Assigned' : target.status;

      const updated: BookingRecord = {
        ...target,
        assignedStaffId: staffId || undefined,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };

      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));

      if (selectedStaff) {
        const generated = createStaffAssignedSms(updated, selectedStaff, smsConfig);
        if (generated.length > 0) {
          appendSms(generated, `Assigned to ${selectedStaff.name}`);
        } else {
          pushToast(`Assigned to ${selectedStaff.name}`, `Booking ${bookingId} updated`, 'teal');
        }
      } else {
        pushToast(`Staff unassigned`, `Booking ${bookingId} updated`, 'slate');
      }
    },
    [bookings, staff, smsConfig, appendSms, pushToast]
  );

  const assignBookingShop = useCallback(
    (bookingId: string, shopId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const selectedShop = shops.find((s) => s.id === shopId);
      const nextStatus: BookingStatus =
        shopId && target.status === 'Pending' ? 'Assigned' : target.status;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                partnerShopId: shopId || undefined,
                status: nextStatus,
                updatedAt: new Date().toISOString(),
              }
            : b
        )
      );
      if (selectedShop) {
        pushToast(`Assigned to ${selectedShop.shopName}`, `Booking ${bookingId} updated`, 'teal');
      } else {
        pushToast('Shop partner unassigned', `Booking ${bookingId} updated`, 'slate');
      }
    },
    [bookings, shops, pushToast]
  );

  const attachBookingReport = useCallback(
    (bookingId: string, reportUrl: string, reportName: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: BookingRecord = {
        ...target,
        reportUrl,
        reportName: reportName || `${bookingId}_Report.pdf`,
        reportUploadedAt: now,
        updatedAt: now,
      };
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      const sms = createReportUploadedSms(updated, updated.reportName || 'Report');
      appendSms(sms, `Report Uploaded (${bookingId})`);
    },
    [bookings, appendSms]
  );

  const settleStaffPayouts = useCallback(
    (staffId: string, note?: string) => {
      const member = staff.find((s) => s.id === staffId);
      if (!member) return;

      const pendingBookings = bookings.filter(
        (b) => b.assignedStaffId === staffId && b.status === 'Completed' && !b.settledAt
      );
      if (pendingBookings.length === 0) return;

      const now = new Date().toISOString();
      const settlementId = `SET-${Date.now().toString().slice(-5)}`;
      const payoutAmount = pendingBookings.reduce(
        (sum, b) => sum + calculateBookingProfit(b, services).baseCost,
        0
      );
      const bookingIds = pendingBookings.map((b) => b.id);

      const settlementRecord: SettlementRecord = {
        id: settlementId,
        staffId: member.id,
        staffName: member.name,
        staffRole: member.role,
        bookingIds,
        jobsCount: pendingBookings.length,
        payoutAmount,
        settledAt: now,
        note: note?.trim() || 'Weekly commission / vendor payout cleared',
      };

      setBookings((prev) =>
        prev.map((b) =>
          bookingIds.includes(b.id)
            ? { ...b, settledAt: now, settlementId, updatedAt: now }
            : b
        )
      );
      setSettlements((prev) => [settlementRecord, ...prev]);
      pushToast(
        `Settlement Logged (${settlementId})`,
        `Cleared ₹${payoutAmount.toLocaleString('en-IN')} payout for ${member.name}`,
        'teal'
      );
    },
    [bookings, staff, services, pushToast]
  );

  const sendBookingReminder = useCallback(
    (bookingId: string): number => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return 0;
      const assignedStaff = staff.find((s) => s.id === target.assignedStaffId);
      const reminders = createReminderSms(target, assignedStaff, smsConfig);
      appendSms(reminders, `Reminder Sent (${bookingId})`);
      return reminders.length;
    },
    [bookings, staff, smsConfig, appendSms]
  );

  const sendBulkUpcomingReminders = useCallback((): number => {
    const activeBookings = bookings.filter(
      (b) => b.status === 'Pending' || b.status === 'Assigned'
    );
    const allReminders: SmsNotification[] = [];
    for (const booking of activeBookings) {
      const assignedStaff = staff.find((s) => s.id === booking.assignedStaffId);
      allReminders.push(...createReminderSms(booking, assignedStaff, smsConfig));
    }
    if (allReminders.length > 0) {
      setSmsLogs((prev) => [...allReminders, ...prev].slice(0, 150));
      pushToast(
        `${allReminders.length} Automated Reminders Sent`,
        `Notified customers & assigned staff for ${activeBookings.length} active bookings`,
        'teal'
      );
    } else {
      pushToast('No active bookings', 'All pending or assigned bookings are clear', 'amber');
    }
    return allReminders.length;
  }, [bookings, staff, smsConfig, pushToast]);

  const addCategory = useCallback(
    (category: Omit<CategoryItem, 'id'>): CategoryItem => {
      const slug = category.nameEn
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      const newCategory: CategoryItem = {
        ...category,
        id: `cat-${slug || 'custom'}-${Date.now().toString(36).slice(-4)}`,
        nameEn: category.nameEn.trim(),
        nameHi: category.nameHi.trim(),
        icon: category.icon.trim() || '✨',
        displayOrder: Number.isFinite(category.displayOrder) ? category.displayOrder : 99,
      };
      setCategories((prev) =>
        [...prev, newCategory].sort(
          (a, b) => a.displayOrder - b.displayOrder || a.nameEn.localeCompare(b.nameEn)
        )
      );
      pushToast(
        'Category Created · नई श्रेणी बनी',
        `${newCategory.icon} ${newCategory.nameEn} is ready for services`,
        'teal'
      );
      return newCategory;
    },
    [pushToast]
  );

  const updateCategory = useCallback(
    (category: CategoryItem) => {
      const normalized: CategoryItem = {
        ...category,
        nameEn: category.nameEn.trim(),
        nameHi: category.nameHi.trim(),
        icon: category.icon.trim() || '✨',
      };
      setCategories((prev) =>
        prev
          .map((c) => (c.id === normalized.id ? normalized : c))
          .sort((a, b) => a.displayOrder - b.displayOrder || a.nameEn.localeCompare(b.nameEn))
      );
      pushToast(
        normalized.active ? 'Category Enabled (Live)' : 'Category Disabled (Hidden)',
        `${normalized.icon} ${normalized.nameEn} ${
          normalized.active ? 'is now visible on Customer Home' : 'is hidden from Customer Home'
        }`,
        normalized.active ? 'teal' : 'slate'
      );
    },
    [pushToast]
  );

  const deleteCategory = useCallback(
    (categoryId: string): boolean => {
      if (categories.length <= 1) {
        pushToast(
          'Cannot Delete Last Category',
          'At least one category must remain active in the catalog.',
          'amber'
        );
        return false;
      }
      const target = categories.find((c) => c.id === categoryId);
      const remaining = categories.filter((c) => c.id !== categoryId);
      const fallbackCat = remaining[0];
      const linkedServicesCount = services.filter((s) => s.category === categoryId).length;

      setCategories(remaining);
      if (linkedServicesCount > 0 && fallbackCat) {
        setServices((prev) =>
          prev.map((s) => (s.category === categoryId ? { ...s, category: fallbackCat.id } : s))
        );
      }

      pushToast(
        'Category Deleted',
        linkedServicesCount > 0 && fallbackCat
          ? `${target?.nameEn || 'Category'} removed · ${linkedServicesCount} service(s) moved to ${fallbackCat.nameEn}`
          : `${target?.nameEn || 'Category'} removed from catalog`,
        'slate'
      );
      return true;
    },
    [categories, services, pushToast]
  );

  const addService = useCallback(
    (service: Omit<ServiceItem, 'id'>) => {
      const newService: ServiceItem = {
        ...service,
        id: `srv-${Date.now()}`,
      };
      setServices((prev) => [...prev, newService]);
      pushToast('Service Added', `${service.nameEn} is now live on the booking portal`, 'teal');
    },
    [pushToast]
  );

  const updateService = useCallback(
    (service: ServiceItem) => {
      setServices((prev) => prev.map((s) => (s.id === service.id ? service : s)));
      pushToast('Service Updated', `${service.nameEn} saved`, 'teal');
    },
    [pushToast]
  );

  const deleteService = useCallback(
    (serviceId: string) => {
      setServices((prev) => prev.filter((s) => s.id !== serviceId));
      pushToast('Service Removed', 'Catalog updated', 'slate');
    },
    [pushToast]
  );

  const addStaff = useCallback(
    (member: Omit<StaffMember, 'id'>) => {
      const newMember: StaffMember = {
        ...member,
        id: `stf-${Date.now()}`,
      };
      setStaff((prev) => [...prev, newMember]);
      pushToast('Staff Added', `${member.name} (${member.role}) added`, 'teal');
    },
    [pushToast]
  );

  const updateStaff = useCallback(
    (member: StaffMember) => {
      setStaff((prev) => prev.map((s) => (s.id === member.id ? member : s)));
      pushToast('Staff Updated', `${member.name} saved`, 'teal');
    },
    [pushToast]
  );

  const deleteStaff = useCallback(
    (staffId: string) => {
      setStaff((prev) => prev.filter((s) => s.id !== staffId));
      pushToast('Staff Removed', 'Team roster updated', 'slate');
    },
    [pushToast]
  );

  const updateSmsConfig = useCallback((patch: Partial<SmsAutomationConfig>) => {
    setSmsConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const addCustomer = useCallback(
    (customer: Omit<CustomerRecord, 'id' | 'createdAt'>): CustomerRecord | null => {
      const cleanMobile = customer.mobile.replace(/\D/g, '').slice(0, 10);
      if (!customer.name.trim() || cleanMobile.length !== 10) return null;

      const existing = customers.find((c) => c.mobile.replace(/\D/g, '') === cleanMobile);
      if (existing) {
        pushToast(
          'Customer Already Exists',
          `+91 ${cleanMobile} is already registered under ${existing.name}`,
          'amber'
        );
        return null;
      }

      const record: CustomerRecord = {
        ...customer,
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: customer.name.trim(),
        mobile: cleanMobile,
        referralCode:
          customer.referralCode || generateCustomerReferralCode(customer.name.trim(), cleanMobile),
        age: customer.age?.trim() || undefined,
        gender: customer.gender || undefined,
        address: customer.address.trim(),
        pincode: customer.pincode?.trim() || '813213',
        createdAt: new Date().toISOString(),
      };
      setCustomers((prev) => [record, ...prev]);
      pushToast(
        'Customer Added · ग्राहक जुड़ गया',
        `${record.name} (+91 ${record.mobile}) saved`,
        'teal'
      );
      return record;
    },
    [customers, pushToast]
  );

  const updateCustomer = useCallback(
    (customer: CustomerRecord) => {
      const cleanMobile = customer.mobile.replace(/\D/g, '').slice(0, 10);
      const normalized: CustomerRecord = {
        ...customer,
        name: customer.name.trim(),
        mobile: cleanMobile,
        age: customer.age?.trim() || undefined,
        gender: customer.gender || undefined,
        address: customer.address.trim(),
      };
      setCustomers((prev) => prev.map((c) => (c.id === normalized.id ? normalized : c)));
      pushToast('Customer Updated', `${normalized.name} saved`, 'teal');
    },
    [pushToast]
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      const target = customers.find((c) => c.id === customerId);
      setCustomers((prev) => prev.filter((c) => c.id !== customerId));
      pushToast(
        'Customer Deleted · ग्राहक हटाया गया',
        target ? `${target.name} removed from directory` : 'Customer record removed',
        'slate'
      );
    },
    [customers, pushToast]
  );

  const authenticateCustomerWithPin = useCallback(
    (mobile: string, pin: string): { ok: boolean; isNewCustomer?: boolean; error?: string } => {
      const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
      const cleanPin = pin.replace(/\D/g, '').slice(0, 6);

      if (cleanMobile.length !== 10) {
        return {
          ok: false,
          error: 'Enter a valid 10-digit mobile number · सही 10 अंकों का मोबाइल नंबर दर्ज करें।',
        };
      }
      if (!isValidSixDigitPin(cleanPin)) {
        return {
          ok: false,
          error: 'Security PIN must be exactly 6 numeric digits · 6 अंकों का पिन दर्ज करें।',
        };
      }

      const existingCustomer = customers.find(
        (c) => c.mobile.replace(/\D/g, '') === cleanMobile
      );
      const existingBooking = bookings.find(
        (b) => b.mobile.replace(/\D/g, '') === cleanMobile
      );

      if (existingCustomer) {
        const storedPin = normalizeSixDigitPin(existingCustomer.pin, DEFAULT_USER_PIN);
        if (storedPin !== cleanPin) {
          return {
            ok: false,
            error: 'Incorrect 6-digit Security PIN · गलत 6 अंकों का सुरक्षा पिन।',
          };
        }

        const resolvedName = existingCustomer.name?.trim() || existingBooking?.customerName || '';
        const resolvedReferralCode =
          existingCustomer.referralCode ||
          generateCustomerReferralCode(resolvedName || 'USER', cleanMobile);
        const nextProfile: CustomerProfile = {
          name: resolvedName,
          mobile: cleanMobile,
          referralCode: resolvedReferralCode,
          address: existingCustomer.address?.trim() || existingBooking?.address || '',
          pincode: existingCustomer.pincode?.trim() || existingBooking?.pincode || '813213',
          serviceAreaId:
            existingBooking?.visitFee && existingBooking.visitFee > 0
              ? 'nearby-villages'
              : 'sultanganj-town',
          loggedInAt: new Date().toISOString(),
        };
        setCustomerProfile(nextProfile);
        pushToast(
          resolvedName ? `Welcome back, ${resolvedName}` : `Signed In (+91 ${cleanMobile})`,
          'You are logged in with your 6-digit PIN · लॉगिन सफल रहा',
          'teal'
        );
        return { ok: true, isNewCustomer: false };
      }

      // Auto-register new customer with Mobile + 6-digit PIN
      const resolvedName = existingBooking?.customerName?.trim() || '';
      const resolvedAddress = existingBooking?.address?.trim() || '';
      const resolvedPincode = existingBooking?.pincode?.trim() || '813213';
      const resolvedReferralCode = generateCustomerReferralCode(
        resolvedName || 'USER',
        cleanMobile
      );

      const newRecord: CustomerRecord = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: resolvedName,
        mobile: cleanMobile,
        pin: cleanPin,
        referralCode: resolvedReferralCode,
        address: resolvedAddress,
        pincode: resolvedPincode,
        source: 'Portal',
        createdAt: new Date().toISOString(),
      };
      setCustomers((prev) => [newRecord, ...prev]);

      const nextProfile: CustomerProfile = {
        name: resolvedName,
        mobile: cleanMobile,
        referralCode: resolvedReferralCode,
        address: resolvedAddress,
        pincode: resolvedPincode,
        serviceAreaId: 'sultanganj-town',
        loggedInAt: new Date().toISOString(),
      };
      setCustomerProfile(nextProfile);
      pushToast(
        `Account Created (+91 ${cleanMobile})`,
        'Auto-registered with your 6-digit PIN · आप लॉगिन हो गए हैं',
        'teal'
      );
      return { ok: true, isNewCustomer: true };
    },
    [bookings, customers, pushToast]
  );

  const loginCustomerWithPin = useCallback(
    (
      mobile: string,
      pin: string
    ): { ok: boolean; notRegistered?: boolean; error?: string } => {
      const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
      const cleanPin = pin.replace(/\D/g, '').slice(0, 6);

      if (cleanMobile.length !== 10) {
        return {
          ok: false,
          error: 'Enter a valid 10-digit mobile number · सही 10 अंकों का मोबाइल नंबर डालें।',
        };
      }
      if (!isValidSixDigitPin(cleanPin)) {
        return {
          ok: false,
          error: 'Enter a valid 6-digit numeric PIN · 6 अंकों का पिन दर्ज करें।',
        };
      }

      const existingCustomer = customers.find(
        (c) => c.mobile.replace(/\D/g, '') === cleanMobile
      );
      if (!existingCustomer) {
        return {
          ok: false,
          notRegistered: true,
          error: 'Number not registered. Please switch to the Signup tab.',
        };
      }

      const storedPin = normalizeSixDigitPin(existingCustomer.pin, DEFAULT_USER_PIN);
      if (storedPin !== cleanPin) {
        return {
          ok: false,
          error: 'Incorrect 6-digit PIN · गलत 6 अंकों का पिन।',
        };
      }

      const existingBooking = bookings.find(
        (b) => b.mobile.replace(/\D/g, '') === cleanMobile
      );
      const resolvedName = existingCustomer.name?.trim() || existingBooking?.customerName || '';
      const resolvedReferralCode =
        existingCustomer.referralCode ||
        generateCustomerReferralCode(resolvedName || 'USER', cleanMobile);
      const nextProfile: CustomerProfile = {
        name: resolvedName,
        mobile: cleanMobile,
        referralCode: resolvedReferralCode,
        referredByCode: existingCustomer.referredByCode,
        address: existingCustomer.address?.trim() || existingBooking?.address || '',
        pincode: existingCustomer.pincode?.trim() || existingBooking?.pincode || '813213',
        serviceAreaId:
          existingBooking?.visitFee && existingBooking.visitFee > 0
            ? 'nearby-villages'
            : 'sultanganj-town',
        loggedInAt: new Date().toISOString(),
      };
      setCustomerProfile(nextProfile);
      pushToast(
        resolvedName ? `Welcome back, ${resolvedName}` : `Signed In (+91 ${cleanMobile})`,
        'You are logged in with your 6-digit PIN · लॉगिन सफल रहा',
        'teal'
      );
      return { ok: true };
    },
    [bookings, customers, pushToast]
  );

  const signupCustomerWithPin = useCallback(
    (
      mobile: string,
      pin: string,
      referralCode?: string
    ): { ok: boolean; alreadyExists?: boolean; error?: string } => {
      const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
      const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
      const cleanRef = (referralCode || '')
        .replace(/[^A-Za-z0-9_-]/g, '')
        .toUpperCase()
        .slice(0, 24);

      if (cleanMobile.length !== 10) {
        return {
          ok: false,
          error: 'Enter a valid 10-digit mobile number · सही 10 अंकों का मोबाइल नंबर डालें।',
        };
      }
      if (!isValidSixDigitPin(cleanPin)) {
        return {
          ok: false,
          error: 'Create a valid 6-digit numeric PIN · 6 अंकों का पिन बनाएं।',
        };
      }

      const existingCustomer = customers.find(
        (c) => c.mobile.replace(/\D/g, '') === cleanMobile
      );
      if (existingCustomer) {
        return {
          ok: false,
          alreadyExists: true,
          error: 'Account already exists. Please login.',
        };
      }

      let validatedReferredBy: string | undefined;
      if (cleanRef) {
        const partnerMatch = partnerReferralCodes.find(
          (p) => p.active && p.code.trim().toUpperCase() === cleanRef
        );
        const customerMatch = customers.find(
          (c) =>
            (c.referralCode || generateCustomerReferralCode(c.name || 'USER', c.mobile))
              .trim()
              .toUpperCase() === cleanRef &&
            c.mobile.replace(/\D/g, '') !== cleanMobile
        );
        if (!partnerMatch && !customerMatch) {
          return {
            ok: false,
            error: `Referral code "${cleanRef}" was not found. Clear it or enter a valid code.`,
          };
        }
        validatedReferredBy = cleanRef;
      }

      const existingBooking = bookings.find(
        (b) => b.mobile.replace(/\D/g, '') === cleanMobile
      );
      const resolvedName = existingBooking?.customerName?.trim() || '';
      const resolvedAddress = existingBooking?.address?.trim() || '';
      const resolvedPincode = existingBooking?.pincode?.trim() || '813213';
      const resolvedReferralCode = generateCustomerReferralCode(
        resolvedName || 'USER',
        cleanMobile
      );

      const newRecord: CustomerRecord = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: resolvedName,
        mobile: cleanMobile,
        pin: cleanPin,
        referralCode: resolvedReferralCode,
        referredByCode: validatedReferredBy,
        address: resolvedAddress,
        pincode: resolvedPincode,
        source: 'Portal',
        createdAt: new Date().toISOString(),
      };
      setCustomers((prev) => [newRecord, ...prev]);

      const nextProfile: CustomerProfile = {
        name: resolvedName,
        mobile: cleanMobile,
        referralCode: resolvedReferralCode,
        referredByCode: validatedReferredBy,
        address: resolvedAddress,
        pincode: resolvedPincode,
        serviceAreaId: 'sultanganj-town',
        loggedInAt: new Date().toISOString(),
      };
      setCustomerProfile(nextProfile);
      pushToast(
        `Account Created (+91 ${cleanMobile})`,
        validatedReferredBy
          ? `Signed up with referral ${validatedReferredBy} · खाता बन गया`
          : 'Signed in with your 6-digit PIN · खाता सफलतापूर्वक बन गया',
        'teal'
      );
      return { ok: true };
    },
    [bookings, customers, partnerReferralCodes, pushToast]
  );

  const loginCustomer = useCallback(
    (profile: Omit<CustomerProfile, 'loggedInAt'>) => {
      const cleanMobile = profile.mobile.replace(/\D/g, '').slice(0, 10);
      const existingCustomer = customers.find(
        (c) => c.mobile.replace(/\D/g, '') === cleanMobile
      );
      const existingBooking = bookings.find(
        (b) => b.mobile.replace(/\D/g, '') === cleanMobile
      );
      const resolvedName =
        profile.name.trim() ||
        existingCustomer?.name ||
        existingBooking?.customerName ||
        '';
      const resolvedReferralCode =
        existingCustomer?.referralCode ||
        profile.referralCode ||
        generateCustomerReferralCode(resolvedName || 'USER', cleanMobile);
      const nextProfile: CustomerProfile = {
        name: resolvedName,
        mobile: cleanMobile,
        referralCode: resolvedReferralCode,
        address:
          profile.address.trim() ||
          existingCustomer?.address ||
          existingBooking?.address ||
          '',
        pincode:
          profile.pincode.trim() ||
          existingCustomer?.pincode ||
          existingBooking?.pincode ||
          '813213',
        serviceAreaId:
          profile.serviceAreaId ||
          (existingBooking?.visitFee && existingBooking.visitFee > 0
            ? 'nearby-villages'
            : 'sultanganj-town'),
        loggedInAt: new Date().toISOString(),
      };
      setCustomerProfile(nextProfile);

      if (!existingCustomer) {
        setCustomers((prev) => [
          {
            id: `cust-${Date.now()}`,
            name: nextProfile.name,
            mobile: nextProfile.mobile,
            pin: DEFAULT_USER_PIN,
            referralCode: resolvedReferralCode,
            address: nextProfile.address || '',
            pincode: nextProfile.pincode,
            source: 'Portal',
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      pushToast(
        nextProfile.name ? `Welcome, ${nextProfile.name}` : `Signed In (+91 ${cleanMobile})`,
        'Details will auto-fill during booking · आपकी जानकारी सेव हो गई',
        'teal'
      );
    },
    [bookings, customers, pushToast]
  );

  const registerCustomer = useCallback(
    (input: {
      name: string;
      mobile: string;
      pin?: string;
      age?: string;
      gender?: CustomerGender;
      address: string;
      pincode: string;
      serviceAreaId: string;
    }): { ok: boolean; alreadyExists?: boolean; error?: string } => {
      const cleanMobile = input.mobile.replace(/\D/g, '').slice(0, 10);
      const cleanSecurityPin = (input.pin || DEFAULT_USER_PIN).replace(/\D/g, '').slice(0, 6);
      if (cleanMobile.length !== 10) {
        return {
          ok: false,
          error: 'Please enter a valid 10-digit mobile number · सही 10 अंकों का मोबाइल नंबर डालें।',
        };
      }
      if (!isValidSixDigitPin(cleanSecurityPin)) {
        return {
          ok: false,
          error: 'Security PIN must be exactly 6 numeric digits · 6 अंकों का पिन डालें।',
        };
      }

      const existing = customers.find((c) => c.mobile.replace(/\D/g, '') === cleanMobile);
      if (existing) {
        return {
          ok: false,
          alreadyExists: true,
          error: `Mobile +91 ${cleanMobile} is already registered. Please sign in with your 6-digit PIN.`,
        };
      }

      const cleanPincode = input.pincode.replace(/\D/g, '').slice(0, 6) || '813213';
      const generatedRefCode = generateCustomerReferralCode(
        input.name.trim() || 'USER',
        cleanMobile
      );
      const newRecord: CustomerRecord = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: input.name.trim(),
        mobile: cleanMobile,
        pin: cleanSecurityPin,
        referralCode: generatedRefCode,
        age: input.age?.trim() || undefined,
        gender: input.gender || undefined,
        address: input.address.trim(),
        pincode: cleanPincode,
        source: 'Portal',
        createdAt: new Date().toISOString(),
      };
      setCustomers((prev) => [newRecord, ...prev]);

      const nextProfile: CustomerProfile = {
        name: newRecord.name,
        mobile: newRecord.mobile,
        referralCode: generatedRefCode,
        address: newRecord.address,
        pincode: cleanPincode,
        serviceAreaId: input.serviceAreaId || 'sultanganj-town',
        loggedInAt: new Date().toISOString(),
      };
      setCustomerProfile(nextProfile);

      pushToast(
        nextProfile.name
          ? `Account Created — Welcome, ${nextProfile.name}!`
          : `Account Created (+91 ${cleanMobile})`,
        'Signed in with your 6-digit PIN · खाता सफलतापूर्वक बन गया',
        'teal'
      );
      return { ok: true };
    },
    [customers, pushToast]
  );

  const updateCustomerProfile = useCallback(
    (patch: Partial<Omit<CustomerProfile, 'loggedInAt'>>) => {
      setCustomerProfile((prev) => {
        if (!prev) return prev;
        const nextName = patch.name !== undefined ? patch.name.trim() : prev.name;
        const nextMobile = (patch.mobile ?? prev.mobile).replace(/\D/g, '').slice(0, 10);
        const nextReferralCode =
          prev.referralCode && !prev.referralCode.startsWith('USER')
            ? prev.referralCode
            : nextName
            ? generateCustomerReferralCode(nextName, nextMobile)
            : prev.referralCode || generateCustomerReferralCode('USER', nextMobile);
        const updated: CustomerProfile = {
          ...prev,
          ...patch,
          name: nextName,
          mobile: nextMobile,
          referralCode: patch.referralCode || nextReferralCode,
        };

        // Keep CustomerRecord in sync whenever customer updates profile or checks out
        setCustomers((prevCustomers) =>
          prevCustomers.map((c) =>
            c.mobile.replace(/\D/g, '') === prev.mobile.replace(/\D/g, '')
              ? {
                  ...c,
                  name: updated.name || c.name,
                  address: updated.address || c.address,
                  pincode: updated.pincode || c.pincode,
                  referralCode: updated.referralCode || c.referralCode,
                }
              : c
          )
        );
        return updated;
      });
    },
    []
  );

  const registerStaff = useCallback(
    (input: RegisterStaffInput): { ok: boolean; error?: string } => {
      const cleanPhone = input.phone.replace(/\D/g, '').slice(0, 10);
      const cleanPin = input.pin.replace(/\D/g, '').slice(0, 6);
      const selectedSkills = (
        input.specialties && input.specialties.length > 0
          ? input.specialties
          : input.specialty
          ? [input.specialty]
          : []
      ).filter(Boolean);

      if (
        !input.name.trim() ||
        cleanPhone.length !== 10 ||
        !isValidSixDigitPin(cleanPin) ||
        selectedSkills.length === 0
      ) {
        return {
          ok: false,
          error:
            'Please fill name, 10-digit mobile, 6-digit numeric PIN, and select at least one skill/role.',
        };
      }
      const existing = staff.find((s) => s.phone.replace(/\D/g, '') === cleanPhone);
      if (existing) {
        return {
          ok: false,
          error: `Mobile +91 ${cleanPhone} is already registered (${existing.approvalStatus || 'Approved'}).`,
        };
      }
      const isLab = isLabOrNursingStaff({
        role: 'Technician',
        specialties: selectedSkills,
        specialty: selectedSkills.join(', '),
      });
      const newMember: StaffMember = {
        id: `stf-${Date.now()}`,
        name: input.name.trim(),
        role: isLab ? 'Phlebotomist' : 'Technician',
        specialty: selectedSkills.join(', '),
        specialties: selectedSkills,
        phone: cleanPhone,
        area: input.area.trim() || 'Sultanganj',
        pincode: input.pincode.replace(/\D/g, '').slice(0, 6) || '813213',
        pin: cleanPin,
        approvalStatus: 'Pending Approval',
        isOnline: false,
        active: false,
        createdAt: new Date().toISOString(),
      };
      setStaff((prev) => [newMember, ...prev]);
      pushToast(
        'Staff Registration Submitted',
        `${newMember.name} is Pending Admin Approval`,
        'teal'
      );
      return { ok: true };
    },
    [staff, pushToast]
  );

  const loginStaff = useCallback(
    (phone: string, pin: string): { ok: boolean; error?: string } => {
      const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
      const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
      if (!isValidSixDigitPin(cleanPin)) {
        return { ok: false, error: 'Enter a valid 6-digit numeric PIN.' };
      }
      const member = staff.find((s) => s.phone.replace(/\D/g, '') === cleanPhone);
      if (!member) {
        return { ok: false, error: 'No Field Staff account found with this mobile number.' };
      }
      if (normalizeSixDigitPin(member.pin, DEFAULT_USER_PIN) !== cleanPin) {
        return { ok: false, error: 'Incorrect 6-digit Security PIN.' };
      }
      const status = member.approvalStatus || 'Approved';
      if (status === 'Pending Approval') {
        return {
          ok: false,
          error: 'Your account is Pending Approval by Admin. Please check back once approved.',
        };
      }
      if (status === 'Rejected') {
        return {
          ok: false,
          error: 'Your registration was rejected by Admin. Contact QuickCare Desk.',
        };
      }
      if (status === 'Deactivated') {
        return {
          ok: false,
          error: 'Your account has been deactivated by Admin.',
        };
      }
      setStaffSessionId(member.id);
      pushToast(`Welcome, ${member.name}`, 'Field Staff Dashboard unlocked', 'teal');
      return { ok: true };
    },
    [staff, pushToast]
  );

  const logoutStaff = useCallback(() => {
    setStaffSessionId(null);
    pushToast('Staff Logged Out', 'Duty session closed', 'slate');
  }, [pushToast]);

  const toggleStaffDuty = useCallback(
    (staffId: string) => {
      setStaff((prev) =>
        prev.map((m) => {
          if (m.id !== staffId) return m;
          const nextOnline = !m.isOnline;
          pushToast(
            nextOnline ? 'You are now ONLINE · ड्यूटी चालू' : 'You are now OFFLINE · ड्यूटी बंद',
            nextOnline ? 'Ready to receive assigned visits' : 'Marked off-duty',
            nextOnline ? 'teal' : 'slate'
          );
          return { ...m, isOnline: nextOnline };
        })
      );
    },
    [pushToast]
  );

  const startStaffJob = useCallback(
    (bookingId: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, staffJobStage: 'started' as const, jobStartedAt: now, updatedAt: now }
            : b
        )
      );
      pushToast(`Job Started (${bookingId})`, 'Visit marked In Progress', 'teal');
    },
    [pushToast]
  );

  const markStaffOnTheWay = useCallback(
    (bookingId: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                staffJobStage:
                  b.staffJobStage === 'started' || b.staffJobStage === 'completed'
                    ? b.staffJobStage
                    : ('on_the_way' as const),
                onTheWayAt: b.onTheWayAt || now,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        `On the Way (${bookingId}) · रास्ते में हैं`,
        'Step 1 complete · Next: verify customer 4-digit OTP on arrival',
        'teal'
      );
    },
    [pushToast]
  );

  const verifyOtpAndStartJob = useCallback(
    (bookingId: string, otpInput: string): { ok: boolean; error?: string } => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'Booking not found.' };
      if (otpInput.trim() !== target.serviceOtp) {
        return {
          ok: false,
          error: 'Invalid 4-digit Customer Verification OTP. Ask customer for their OTP.',
        };
      }
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                staffJobStage: 'started' as const,
                onTheWayAt: b.onTheWayAt || now,
                otpVerifiedAt: now,
                jobStartedAt: now,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        `OTP Verified & Job Started (${bookingId})`,
        'Step 2 complete · Upload proof photo(s) to finish job',
        'teal'
      );
      return { ok: true };
    },
    [bookings, pushToast]
  );

  const uploadJobProofPhoto = useCallback(
    (bookingId: string, photoDataUrl: string, photoName: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                workProofImage: photoDataUrl,
                workProofName: photoName || `${bookingId}_sample_vial.jpg`,
                workProofUploadedAt: now,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        'Sample Vial Photo Uploaded',
        `Attached to ${bookingId} · सैंपल फोटो सेव हो गई`,
        'teal'
      );
    },
    [pushToast]
  );

  const uploadJobBeforePhoto = useCallback(
    (bookingId: string, photoDataUrl: string, photoName: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                beforeWorkImage: photoDataUrl,
                beforeWorkName: photoName || `${bookingId}_before.jpg`,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        'Before Work Photo Uploaded',
        `Saved for ${bookingId} · काम से पहले की फोटो सेव हुई`,
        'teal'
      );
    },
    [pushToast]
  );

  const uploadJobAfterPhoto = useCallback(
    (bookingId: string, photoDataUrl: string, photoName: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                afterWorkImage: photoDataUrl,
                afterWorkName: photoName || `${bookingId}_after.jpg`,
                workProofImage: photoDataUrl,
                workProofName: photoName || `${bookingId}_after.jpg`,
                workProofUploadedAt: now,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        'After Work Photo Uploaded',
        `Saved for ${bookingId} · काम के बाद की फोटो सेव हुई`,
        'teal'
      );
    },
    [pushToast]
  );

  const toggleSampleDroppedAtLab = useCallback(
    (bookingId: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                sampleDroppedAtLab: !b.sampleDroppedAtLab,
                updatedAt: now,
              }
            : b
        )
      );
    },
    []
  );

  const completeStaffJobAfterProof = useCallback(
    (bookingId: string, isLabJob: boolean): { ok: boolean; error?: string } => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'Booking not found.' };

      const isOtpStarted = Boolean(target.otpVerifiedAt || target.jobStartedAt);
      if (!isOtpStarted) {
        return {
          ok: false,
          error: 'Please complete Step 2 (Verify Customer OTP & Start) first.',
        };
      }

      if (isLabJob) {
        if (!target.workProofImage) {
          return {
            ok: false,
            error: 'Sample Vial Photo is required before completing a lab collection job.',
          };
        }
        if (!target.sampleDroppedAtLab) {
          return {
            ok: false,
            error: 'Please toggle "Sample Dropped at Lab" before completing this job.',
          };
        }
      } else {
        if (!target.beforeWorkImage || !target.afterWorkImage) {
          return {
            ok: false,
            error:
              'Both Before Work Photo and After Work Photo are required before completing this job.',
          };
        }
      }

      updateBookingStatus(bookingId, 'Completed');
      return { ok: true };
    },
    [bookings, updateBookingStatus]
  );

  const completeStaffJobWithOtp = useCallback(
    (bookingId: string, otpInput: string): { ok: boolean; error?: string } => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'Booking not found.' };
      if (!target.workProofImage) {
        return {
          ok: false,
          error:
            'Please upload a Work / Sample Photo proof before marking this job Completed.',
        };
      }
      if (otpInput.trim() !== target.serviceOtp) {
        return {
          ok: false,
          error: 'Invalid 4-digit Customer Verification OTP. Please ask customer for their OTP.',
        };
      }
      updateBookingStatus(bookingId, 'Completed');
      return { ok: true };
    },
    [bookings, updateBookingStatus]
  );

  const addBookingAddOn = useCallback(
    (bookingId: string, itemName: string, price: number) => {
      const trimmedName = itemName.trim();
      const safePrice = Math.max(0, Math.round(Number(price) || 0));
      if (!trimmedName || safePrice <= 0) return;

      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) => {
          if (b.id !== bookingId) return b;
          const addOnLine: BookingServiceLine = {
            serviceId: `addon-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            nameEn: `${trimmedName} (On-Site Add-On)`,
            nameHi: 'ऑन-साइट अतिरिक्त शुल्क',
            category: b.items[0]?.category || 'home',
            price: safePrice,
            baseCost: Math.round(safePrice * 0.65),
            quantity: 1,
            isAddOn: true,
          };
          const nextItems = [...b.items, addOnLine];
          const nextSubtotal = nextItems.reduce((sum, l) => sum + l.price * l.quantity, 0);
          const nextTotal = Math.max(
            0,
            nextSubtotal +
              (b.visitFee ?? 0) +
              (b.expressFee ?? 0) -
              (b.discountAmount ?? 0) -
              (b.walletDiscount ?? 0)
          );
          return {
            ...b,
            items: nextItems,
            subtotalAmount: nextSubtotal,
            totalAmount: nextTotal,
            updatedAt: now,
          };
        })
      );
      pushToast(
        'Extra Item Added to Bill · बिल अपडेट हुआ',
        `${trimmedName} (+₹${safePrice.toLocaleString('en-IN')}) added to ${bookingId}`,
        'teal'
      );
    },
    [pushToast]
  );

  const removeBookingAddOn = useCallback(
    (bookingId: string, serviceId: string) => {
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) => {
          if (b.id !== bookingId) return b;
          const nextItems = b.items.filter((i) => i.serviceId !== serviceId);
          const nextSubtotal = nextItems.reduce((sum, l) => sum + l.price * l.quantity, 0);
          const nextTotal = Math.max(
            0,
            nextSubtotal +
              (b.visitFee ?? 0) +
              (b.expressFee ?? 0) -
              (b.discountAmount ?? 0) -
              (b.walletDiscount ?? 0)
          );
          return {
            ...b,
            items: nextItems,
            subtotalAmount: nextSubtotal,
            totalAmount: nextTotal,
            updatedAt: now,
          };
        })
      );
      pushToast('Add-On Removed', `Updated final bill for ${bookingId}`, 'slate');
    },
    [pushToast]
  );

  const getFamilyMembers = useCallback(
    (mobile: string): FamilyMember[] => {
      const clean = mobile.replace(/\D/g, '').slice(0, 10);
      return familyByMobile[clean] || [];
    },
    [familyByMobile]
  );

  const addFamilyMember = useCallback(
    (mobile: string, member: Omit<FamilyMember, 'id'>) => {
      const clean = mobile.replace(/\D/g, '').slice(0, 10);
      if (clean.length !== 10 || !member.name.trim()) return;
      const newMember: FamilyMember = {
        ...member,
        id: `fam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: member.name.trim(),
        age: member.age.trim(),
      };
      setFamilyByMobile((prev) => ({
        ...prev,
        [clean]: [...(prev[clean] || []), newMember],
      }));
      pushToast(
        'Family Member Saved · परिवार सदस्य जुड़ा',
        `${newMember.name} (${newMember.relation}) added for quick booking`,
        'teal'
      );
    },
    [pushToast]
  );

  const deleteFamilyMember = useCallback(
    (mobile: string, memberId: string) => {
      const clean = mobile.replace(/\D/g, '').slice(0, 10);
      setFamilyByMobile((prev) => ({
        ...prev,
        [clean]: (prev[clean] || []).filter((m) => m.id !== memberId),
      }));
      pushToast('Family Member Removed', 'Updated saved family profiles', 'slate');
    },
    [pushToast]
  );

  const getWallet = useCallback(
    (mobile: string): WalletAccount => {
      const clean = mobile.replace(/\D/g, '').slice(0, 10);
      return walletsByMobile[clean] || { balance: 0, transactions: [] };
    },
    [walletsByMobile]
  );

  const submitBookingRating = useCallback(
    (bookingId: string, rating: number, review: string) => {
      const clamped = Math.max(1, Math.min(5, Math.round(rating)));
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                customerRating: clamped,
                customerReview: review.trim() || undefined,
                ratedAt: now,
                updatedAt: now,
              }
            : b
        )
      );
      pushToast(
        `Rated ${clamped}/5 Stars · धन्यवाद!`,
        'Your feedback helps improve Sultanganj doorstep services',
        'teal'
      );
    },
    [pushToast]
  );

  const registerShop = useCallback(
    (input: RegisterShopInput): { ok: boolean; error?: string } => {
      const cleanMobile = input.mobile.replace(/\D/g, '').slice(0, 10);
      const cleanPin = input.pin.replace(/\D/g, '').slice(0, 6);
      if (
        !input.shopName.trim() ||
        !input.ownerName.trim() ||
        cleanMobile.length !== 10 ||
        !isValidSixDigitPin(cleanPin)
      ) {
        return {
          ok: false,
          error: 'Please fill Shop Name, Owner Name, 10-digit Mobile, and 6-digit numeric PIN.',
        };
      }
      const existing = shops.find((s) => s.mobile.replace(/\D/g, '') === cleanMobile);
      if (existing) {
        return {
          ok: false,
          error: `Mobile +91 ${cleanMobile} is already registered (${existing.approvalStatus}).`,
        };
      }
      const newShop: ShopPartner = {
        id: `shop-${Date.now()}`,
        shopName: input.shopName.trim(),
        ownerName: input.ownerName.trim(),
        mobile: cleanMobile,
        categoryId: input.categoryId || categories[0]?.id || 'home',
        address: input.address.trim() || 'Sultanganj',
        pincode: input.pincode?.replace(/\D/g, '').slice(0, 6) || '813213',
        pin: cleanPin,
        commissionPercent: 15,
        approvalStatus: 'Pending Approval',
        createdAt: new Date().toISOString(),
      };
      setShops((prev) => [newShop, ...prev]);
      pushToast(
        'Partner Shop Registered',
        `${newShop.shopName} is Pending Admin Approval`,
        'teal'
      );
      return { ok: true };
    },
    [shops, categories, pushToast]
  );

  const loginShop = useCallback(
    (mobile: string, pin: string): { ok: boolean; error?: string } => {
      const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
      const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
      if (!isValidSixDigitPin(cleanPin)) {
        return { ok: false, error: 'Enter a valid 6-digit numeric PIN.' };
      }
      const shop = shops.find((s) => s.mobile.replace(/\D/g, '') === cleanMobile);
      if (!shop) {
        return { ok: false, error: 'No Shop / Partner account found with this mobile number.' };
      }
      if (normalizeSixDigitPin(shop.pin, DEFAULT_USER_PIN) !== cleanPin) {
        return { ok: false, error: 'Incorrect 6-digit Security PIN.' };
      }
      if (shop.approvalStatus === 'Pending Approval') {
        return {
          ok: false,
          error: 'Your Shop account is Pending Admin Approval. You will gain access once approved.',
        };
      }
      if (shop.approvalStatus === 'Rejected') {
        return {
          ok: false,
          error: 'Your Shop registration was rejected by Admin.',
        };
      }
      if (shop.approvalStatus === 'Deactivated') {
        return {
          ok: false,
          error: 'Your Shop account has been deactivated by Admin.',
        };
      }
      setShopSessionId(shop.id);
      pushToast(`Welcome, ${shop.shopName}`, 'Shop / Partner Dashboard unlocked', 'teal');
      return { ok: true };
    },
    [shops, pushToast]
  );

  const logoutShop = useCallback(() => {
    setShopSessionId(null);
    pushToast('Shop Logged Out', 'Partner session closed', 'slate');
  }, [pushToast]);

  const submitPartnerService = useCallback(
    (
      shopId: string,
      serviceInput: Omit<
        ServiceItem,
        'id' | 'active' | 'partnerShopId' | 'partnerShopName' | 'approvalStatus'
      >
    ) => {
      const shop = shops.find((s) => s.id === shopId);
      if (!shop) return;
      const newService: ServiceItem = {
        ...serviceInput,
        id: `srv-partner-${Date.now()}`,
        active: false,
        partnerShopId: shop.id,
        partnerShopName: shop.shopName,
        approvalStatus: 'Pending Review',
      };
      setServices((prev) => [newService, ...prev]);
      pushToast(
        'Service Submitted for Review',
        `${newService.nameEn} will go live once approved by Admin`,
        'teal'
      );
    },
    [shops, pushToast]
  );

  const setStaffApprovalStatus = useCallback(
    (staffId: string, status: ApprovalStatus) => {
      const target = staff.find((s) => s.id === staffId);
      setStaff((prev) =>
        prev.map((m) =>
          m.id === staffId
            ? {
                ...m,
                approvalStatus: status,
                active: status === 'Approved',
                isOnline: status === 'Approved' ? Boolean(m.isOnline) : false,
              }
            : m
        )
      );
      if (staffSessionId === staffId && status !== 'Approved') {
        setStaffSessionId(null);
      }
      pushToast(
        `Staff ${status}`,
        target ? `${target.name} marked as ${status}` : 'Staff approval updated',
        status === 'Approved' ? 'teal' : 'slate'
      );
    },
    [staff, staffSessionId, pushToast]
  );

  const setShopApprovalStatus = useCallback(
    (shopId: string, status: ApprovalStatus) => {
      const target = shops.find((s) => s.id === shopId);
      setShops((prev) =>
        prev.map((s) => (s.id === shopId ? { ...s, approvalStatus: status } : s))
      );
      if (shopSessionId === shopId && status !== 'Approved') {
        setShopSessionId(null);
      }
      pushToast(
        `Shop ${status}`,
        target ? `${target.shopName} marked as ${status}` : 'Shop approval updated',
        status === 'Approved' ? 'teal' : 'slate'
      );
    },
    [shops, shopSessionId, pushToast]
  );

  const reviewPartnerService = useCallback(
    (serviceId: string, decision: 'Approved' | 'Rejected') => {
      const target = services.find((s) => s.id === serviceId);
      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId
            ? { ...s, approvalStatus: decision, active: decision === 'Approved' }
            : s
        )
      );
      pushToast(
        decision === 'Approved' ? 'Partner Service Published' : 'Partner Service Rejected',
        target ? target.nameEn : 'Catalog updated',
        decision === 'Approved' ? 'teal' : 'slate'
      );
    },
    [services, pushToast]
  );

  const updateStaffDetails = useCallback(
    (
      staffId: string,
      patch: Partial<
        Pick<StaffMember, 'name' | 'phone' | 'area' | 'pincode' | 'pin' | 'specialties' | 'specialty'>
      >
    ) => {
      const safePatch = { ...patch };
      if (safePatch.pin !== undefined) {
        const cleanPin = safePatch.pin.replace(/\D/g, '').slice(0, 6);
        if (isValidSixDigitPin(cleanPin)) {
          safePatch.pin = cleanPin;
        } else {
          delete safePatch.pin;
        }
      }
      setStaff((prev) =>
        prev.map((m) => (m.id === staffId ? { ...m, ...safePatch } : m))
      );
      pushToast('Staff Updated · स्टाफ विवरण सेव', 'Profile & login PIN updated', 'teal');
    },
    [pushToast]
  );

  const updateShopDetails = useCallback(
    (
      shopId: string,
      patch: Partial<
        Pick<
          ShopPartner,
          'shopName' | 'ownerName' | 'mobile' | 'address' | 'pincode' | 'pin' | 'commissionPercent'
        >
      >
    ) => {
      const safePatch = { ...patch };
      if (safePatch.pin !== undefined) {
        const cleanPin = safePatch.pin.replace(/\D/g, '').slice(0, 6);
        if (isValidSixDigitPin(cleanPin)) {
          safePatch.pin = cleanPin;
        } else {
          delete safePatch.pin;
        }
      }
      setShops((prev) =>
        prev.map((s) => (s.id === shopId ? { ...s, ...safePatch } : s))
      );
      pushToast('Shop Partner Updated', 'Shop details & login PIN saved', 'teal');
    },
    [pushToast]
  );

  const deleteShop = useCallback(
    (shopId: string) => {
      const target = shops.find((s) => s.id === shopId);
      setShops((prev) => prev.filter((s) => s.id !== shopId));
      if (shopSessionId === shopId) setShopSessionId(null);
      pushToast(
        'Shop Removed',
        target ? `${target.shopName} deleted from platform` : 'Shop partner removed',
        'slate'
      );
    },
    [shops, shopSessionId, pushToast]
  );

  const settleShopPayouts = useCallback(
    (shopId: string, note?: string) => {
      const shop = shops.find((s) => s.id === shopId);
      if (!shop) return;

      const unsettled = bookings.filter(
        (b) => b.partnerShopId === shopId && b.status === 'Completed' && !b.settledAt
      );
      if (unsettled.length === 0) {
        pushToast('No pending payouts', `${shop.shopName} has no unsettled completed orders`, 'slate');
        return;
      }

      const now = new Date().toISOString();
      const settlementId = `STL-SHOP-${Date.now().toString().slice(-5)}`;
      const bookingIds = unsettled.map((b) => b.id);
      const payoutAmount = unsettled.reduce((sum, b) => {
        const comm = Math.round((b.totalAmount * (shop.commissionPercent || 15)) / 100);
        return sum + Math.max(0, b.totalAmount - comm);
      }, 0);

      setBookings((prev) =>
        prev.map((b) =>
          bookingIds.includes(b.id)
            ? { ...b, settledAt: now, settlementId, updatedAt: now }
            : b
        )
      );

      const record: SettlementRecord = {
        id: settlementId,
        staffId: shop.id,
        staffName: `${shop.shopName} (Shop)`,
        staffRole: 'Technician',
        bookingIds,
        jobsCount: unsettled.length,
        payoutAmount,
        settledAt: now,
        note: note?.trim() || 'Shop partner settlement',
      };
      setSettlements((prev) => [record, ...prev]);
      pushToast(
        `Shop Settled · ₹${payoutAmount.toLocaleString('en-IN')}`,
        `${unsettled.length} orders marked settled for ${shop.shopName}`,
        'teal'
      );
    },
    [shops, bookings, pushToast]
  );

  const adjustCustomerWallet = useCallback(
    (mobile: string, type: 'credit' | 'debit', amount: number, note: string) => {
      const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
      const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
      if (cleanMobile.length !== 10 || safeAmount <= 0) return;

      setWalletsByMobile((prev) => {
        const current = prev[cleanMobile] || { balance: 0, transactions: [] };
        const nextBalance =
          type === 'credit'
            ? current.balance + safeAmount
            : Math.max(0, current.balance - safeAmount);
        return {
          ...prev,
          [cleanMobile]: {
            balance: nextBalance,
            transactions: [
              {
                id: `wtx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                type,
                amount: safeAmount,
                bookingId: 'ADMIN',
                note:
                  note.trim() ||
                  (type === 'credit' ? 'Admin manual wallet credit' : 'Admin manual wallet debit'),
                createdAt: new Date().toISOString(),
              },
              ...current.transactions,
            ].slice(0, 40),
          },
        };
      });

      pushToast(
        type === 'credit'
          ? `Credited +₹${safeAmount} to Wallet`
          : `Debited -₹${safeAmount} from Wallet`,
        `Updated wallet balance for +91 ${cleanMobile}`,
        type === 'credit' ? 'teal' : 'amber'
      );
    },
    [pushToast]
  );

  const updateAppSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setAppSettings((prev) => ({ ...prev, ...patch }));
      pushToast('App Settings Saved · सेटिंग्स सेव हो गईं', 'Changes applied live across the app', 'teal');
    },
    [pushToast]
  );

  const addPromoCode = useCallback(
    (promo: PromoCodeConfig): { ok: boolean; error?: string } => {
      const cleanCode = promo.code.trim().toUpperCase().replace(/\s+/g, '');
      if (!cleanCode || cleanCode.length < 3) {
        return { ok: false, error: 'Promo code must be at least 3 characters (e.g., SAVE50).' };
      }
      if (promoCodes.some((p) => p.code.toUpperCase() === cleanCode)) {
        return { ok: false, error: `Promo code "${cleanCode}" already exists.` };
      }
      const normalized: PromoCodeConfig = {
        ...promo,
        code: cleanCode,
        value: Math.max(1, Number(promo.value) || 0),
        minSubtotal: Math.max(0, Number(promo.minSubtotal) || 0),
        maxDiscount:
          promo.type === 'percent' && promo.maxDiscount
            ? Math.max(1, Number(promo.maxDiscount))
            : undefined,
        active: true,
      };
      setPromoCodes((prev) => [normalized, ...prev]);
      pushToast(`Promo Code ${cleanCode} Created`, normalized.labelEn, 'teal');
      return { ok: true };
    },
    [promoCodes, pushToast]
  );

  const togglePromoCodeActive = useCallback(
    (code: string) => {
      setPromoCodes((prev) =>
        prev.map((p) => (p.code === code ? { ...p, active: !p.active } : p))
      );
      pushToast('Promo Status Updated', `Toggled ${code}`, 'slate');
    },
    [pushToast]
  );

  const deletePromoCode = useCallback(
    (code: string) => {
      setPromoCodes((prev) => prev.filter((p) => p.code !== code));
      pushToast('Promo Code Deleted', `Removed ${code}`, 'slate');
    },
    [pushToast]
  );

  const addServiceArea = useCallback(
    (area: Omit<ServiceAreaConfig, 'id'>) => {
      const slug = area.labelEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24);
      const created: ServiceAreaConfig = {
        ...area,
        id: `${slug || 'area'}-${Date.now().toString().slice(-4)}`,
        fee: Math.max(0, Number(area.fee) || 0),
        defaultPincode: area.defaultPincode.replace(/\D/g, '').slice(0, 6) || '813213',
        active: true,
      };
      setServiceAreas((prev) => [...prev, created]);
      pushToast('Service Area Added', `${created.labelEn} (Visit Fee: ₹${created.fee})`, 'teal');
    },
    [pushToast]
  );

  const updateServiceArea = useCallback(
    (area: ServiceAreaConfig) => {
      setServiceAreas((prev) => prev.map((a) => (a.id === area.id ? area : a)));
      pushToast('Service Area Updated', area.labelEn, 'teal');
    },
    [pushToast]
  );

  const toggleServiceAreaActive = useCallback(
    (areaId: string) => {
      setServiceAreas((prev) =>
        prev.map((a) => (a.id === areaId ? { ...a, active: !a.active } : a))
      );
      pushToast('Service Area Status Updated', 'Updated area availability', 'slate');
    },
    [pushToast]
  );

  const deleteServiceArea = useCallback(
    (areaId: string) => {
      if (serviceAreas.length <= 1) {
        pushToast('Cannot delete last area', 'Keep at least one serviceable area active', 'amber');
        return;
      }
      setServiceAreas((prev) => prev.filter((a) => a.id !== areaId));
      pushToast('Service Area Removed', 'Deleted from serviceable zones', 'slate');
    },
    [serviceAreas.length, pushToast]
  );

  const addPartnerReferralCode = useCallback(
    (
      partner: Omit<PartnerReferralCode, 'id' | 'createdAt'>
    ): { ok: boolean; error?: string } => {
      const cleanCode = partner.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode.length < 3) {
        return {
          ok: false,
          error: 'Referral code must be at least 3 letters/numbers (e.g. DRSHARMA10).',
        };
      }
      if (!partner.partnerName.trim()) {
        return { ok: false, error: 'Please enter the Doctor / Clinic or Medical Shop name.' };
      }
      if (partnerReferralCodes.some((p) => p.code.toUpperCase() === cleanCode)) {
        return { ok: false, error: `Partner referral code "${cleanCode}" already exists.` };
      }
      const created: PartnerReferralCode = {
        id: `pref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: cleanCode,
        partnerName: partner.partnerName.trim(),
        partnerType: partner.partnerType,
        contactPhone: partner.contactPhone.replace(/\D/g, '').slice(0, 10),
        commissionPercent: Math.min(50, Math.max(1, Number(partner.commissionPercent) || 10)),
        active: partner.active,
        createdAt: new Date().toISOString(),
      };
      setPartnerReferralCodes((prev) => [created, ...prev]);
      pushToast(
        `Partner Code ${created.code} Created`,
        `${created.partnerName} (${created.commissionPercent}% commission)`,
        'teal'
      );
      return { ok: true };
    },
    [partnerReferralCodes, pushToast]
  );

  const updatePartnerReferralCode = useCallback(
    (partner: PartnerReferralCode) => {
      const cleanCode = partner.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      setPartnerReferralCodes((prev) =>
        prev.map((p) =>
          p.id === partner.id
            ? {
                ...partner,
                code: cleanCode || p.code,
                partnerName: partner.partnerName.trim(),
                contactPhone: partner.contactPhone.replace(/\D/g, '').slice(0, 10),
                commissionPercent: Math.min(
                  50,
                  Math.max(1, Number(partner.commissionPercent) || 10)
                ),
              }
            : p
        )
      );
      pushToast('Partner Code Updated', `${partner.partnerName} saved`, 'teal');
    },
    [pushToast]
  );

  const togglePartnerReferralCodeActive = useCallback(
    (partnerId: string) => {
      setPartnerReferralCodes((prev) =>
        prev.map((p) => (p.id === partnerId ? { ...p, active: !p.active } : p))
      );
      pushToast('Partner Code Status Updated', 'Updated clinic/partner referral status', 'slate');
    },
    [pushToast]
  );

  const deletePartnerReferralCode = useCallback(
    (partnerId: string) => {
      const target = partnerReferralCodes.find((p) => p.id === partnerId);
      setPartnerReferralCodes((prev) => prev.filter((p) => p.id !== partnerId));
      pushToast(
        'Partner Code Deleted',
        target ? `Removed ${target.code}` : 'Partner code removed',
        'slate'
      );
    },
    [partnerReferralCodes, pushToast]
  );

  const settlePartnerReferralCommission = useCallback(
    (partnerReferralId: string) => {
      const partner = partnerReferralCodes.find((p) => p.id === partnerReferralId);
      if (!partner) return;

      const unsettled = bookings.filter(
        (b) =>
          (b.partnerReferralId === partner.id ||
            (b.referralType === 'partner' && b.referralCode === partner.code)) &&
          b.status === 'Completed' &&
          !b.partnerCommissionSettledAt
      );
      if (unsettled.length === 0) {
        pushToast(
          'No Pending Commission',
          `${partner.partnerName} has no unsettled completed referrals`,
          'slate'
        );
        return;
      }

      const now = new Date().toISOString();
      const unsettledIds = new Set(unsettled.map((b) => b.id));
      const commissionTotal = unsettled.reduce((sum, b) => {
        const pct = b.partnerCommissionPercent ?? partner.commissionPercent;
        return sum + Math.round((b.totalAmount * pct) / 100);
      }, 0);

      setBookings((prev) =>
        prev.map((b) =>
          unsettledIds.has(b.id)
            ? { ...b, partnerCommissionSettledAt: now, updatedAt: now }
            : b
        )
      );
      pushToast(
        `Commission Settled · ₹${commissionTotal.toLocaleString('en-IN')}`,
        `Cleared ${unsettled.length} referred order(s) for ${partner.partnerName}`,
        'teal'
      );
    },
    [partnerReferralCodes, bookings, pushToast]
  );

  const resolveReferralCode = useCallback(
    (rawCode: string, customerMobile: string): ReferralResolutionResult => {
      const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
      if (!code) {
        return { ok: false, error: 'Enter a Referral or Clinic Code.' };
      }

      // 1. Check active Partner / Doctor / Medical Shop codes
      const partnerMatch = partnerReferralCodes.find(
        (p) => p.active && p.code.toUpperCase() === code
      );
      if (partnerMatch) {
        return {
          ok: true,
          type: 'partner',
          code: partnerMatch.code,
          partnerReferralId: partnerMatch.id,
          partnerReferralName: partnerMatch.partnerName,
          partnerCommissionPercent: partnerMatch.commissionPercent,
          message: `${partnerMatch.partnerType} code applied: ${partnerMatch.partnerName}`,
        };
      }

      // 2. Check Customer Refer & Earn codes
      const cleanMobile = customerMobile.replace(/\D/g, '').slice(0, 10);
      const customerMatch = customers.find(
        (c) =>
          (c.referralCode || generateCustomerReferralCode(c.name, c.mobile)).toUpperCase() ===
          code
      );
      if (customerMatch) {
        const refMobile = customerMatch.mobile.replace(/\D/g, '').slice(0, 10);
        if (cleanMobile.length === 10 && refMobile === cleanMobile) {
          return {
            ok: false,
            error: 'You cannot use your own referral code. Share it with a friend instead!',
          };
        }
        if (cleanMobile.length === 10) {
          const hasPriorOrder = bookings.some(
            (b) =>
              b.mobile.replace(/\D/g, '').slice(0, 10) === cleanMobile &&
              b.status !== 'Cancelled'
          );
          if (hasPriorOrder) {
            return {
              ok: false,
              error: 'Customer referral cashback is valid on a new customer’s first booking only.',
            };
          }
        }
        const rewardAmt = Math.max(
          0,
          Number(appSettings.referralCashbackAmount ?? REFERRAL_CASHBACK_AMOUNT) || 50
        );
        return {
          ok: true,
          type: 'customer',
          code,
          referrerCustomerMobile: refMobile,
          referrerCustomerName: customerMatch.name,
          rewardAmount: rewardAmt,
          message: `Referred by ${customerMatch.name} — Both earn ₹${rewardAmt} Wallet Cashback when completed!`,
        };
      }

      return {
        ok: false,
        error: `Referral or Clinic code "${code}" not found. Check spelling or ask your friend/clinic.`,
      };
    },
    [partnerReferralCodes, customers, bookings, appSettings.referralCashbackAmount]
  );

  const logoutCustomer = useCallback(() => {
    setCustomerProfile(null);
    pushToast('Logged out · लॉगआउट सफल', 'You can sign in again anytime with OTP', 'slate');
  }, [pushToast]);

  return React.createElement(
    QuickCareContext.Provider,
    {
      value: {
        categories,
        customers,
        services,
        staff,
        shops,
        bookings,
        settlements,
        smsLogs,
        smsConfig,
        toasts,
        dismissToast,
        pushToast,
        createBooking,
        importBookingFromWhatsApp,
        updateBookingStatus,
        assignBookingStaff,
        assignBookingShop,
        attachBookingReport,
        sendBookingReminder,
        sendBulkUpcomingReminders,
        settleStaffPayouts,
        settleShopPayouts,
        addCategory,
        updateCategory,
        deleteCategory,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addService,
        updateService,
        deleteService,
        addStaff,
        updateStaff,
        updateStaffDetails,
        deleteStaff,
        activeStaff,
        registerStaff,
        loginStaff,
        logoutStaff,
        toggleStaffDuty,
        startStaffJob,
        markStaffOnTheWay,
        verifyOtpAndStartJob,
        uploadJobProofPhoto,
        uploadJobBeforePhoto,
        uploadJobAfterPhoto,
        toggleSampleDroppedAtLab,
        completeStaffJobAfterProof,
        completeStaffJobWithOtp,
        addBookingAddOn,
        removeBookingAddOn,
        getFamilyMembers,
        addFamilyMember,
        deleteFamilyMember,
        getWallet,
        adjustCustomerWallet,
        submitBookingRating,
        activeShop,
        registerShop,
        loginShop,
        logoutShop,
        updateShopDetails,
        deleteShop,
        submitPartnerService,
        setStaffApprovalStatus,
        setShopApprovalStatus,
        reviewPartnerService,
        appSettings,
        updateAppSettings,
        promoCodes,
        addPromoCode,
        togglePromoCodeActive,
        deletePromoCode,
        partnerReferralCodes,
        addPartnerReferralCode,
        updatePartnerReferralCode,
        togglePartnerReferralCodeActive,
        deletePartnerReferralCode,
        settlePartnerReferralCommission,
        resolveReferralCode,
        serviceAreas,
        addServiceArea,
        updateServiceArea,
        toggleServiceAreaActive,
        deleteServiceArea,
        updateSmsConfig,
        customerProfile,
        authenticateCustomerWithPin,
        loginCustomerWithPin,
        signupCustomerWithPin,
        registerCustomer,
        loginCustomer,
        updateCustomerProfile,
        logoutCustomer,
      },
    },
    children
  );
};

export function useQuickCareStore(): QuickCareContextValue {
  const ctx = useContext(QuickCareContext);
  if (!ctx) {
    throw new Error('useQuickCareStore must be used inside QuickCareProvider');
  }
  return ctx;
}
