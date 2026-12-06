export type ServiceCategory = string;

export interface CategoryItem {
  id: string;
  nameEn: string;
  nameHi: string;
  icon: string;
  displayOrder: number;
  active: boolean;
}

export const CATEGORY_ICON_OPTIONS = [
  '🩺',
  '🧪',
  '🔧',
  '🏠',
  '❄️',
  '👨‍⚕️',
  '🏍️',
  '🚗',
  '🧹',
  '💇',
  '💊',
  '⚡',
  '🚰',
  '💻',
  '🌿',
  '🛠️',
  '📦',
  '✨',
] as const;

export type BookingStatus = 'Pending' | 'Assigned' | 'Completed' | 'Cancelled';

export type PaymentMode = 'Cash / UPI on Visit' | 'Advance UPI';

export type StaffRole = 'Phlebotomist' | 'Technician';

export type ApprovalStatus = 'Approved' | 'Pending Approval' | 'Rejected' | 'Deactivated';

export const STAFF_SPECIALTIES = [
  'Lab Phlebotomist (Blood Collection)',
  'Nursing / Vitals Staff',
  'Electrician & Inverter Tech',
  'AC & Appliance Technician',
  'Plumber',
  'RO Purifier Technician',
  'Doorstep Bike Mechanic',
] as const;

export type StaffJobStage = 'assigned' | 'on_the_way' | 'started' | 'completed';

export function isLabOrNursingStaff(
  member?: Pick<StaffMember, 'role' | 'specialty' | 'specialties'> | null
): boolean {
  if (!member) return false;
  const list =
    member.specialties && member.specialties.length > 0
      ? member.specialties
      : member.specialty
      ? [member.specialty]
      : [];
  if (list.length > 0) {
    return list.some(
      (s) =>
        s.toLowerCase().includes('phlebotomist') ||
        s.toLowerCase().includes('nursing') ||
        s.toLowerCase().includes('blood')
    );
  }
  return member.role === 'Phlebotomist';
}

export type SmsRecipientType = 'Customer' | 'Staff';

export type SmsEventType =
  | 'Booking Confirmed'
  | 'Staff Assigned'
  | 'Status Update'
  | 'Appointment Reminder'
  | 'Report Uploaded'
  | 'Completed'
  | 'Cancelled';

export interface ServiceItem {
  id: string;
  category: ServiceCategory;
  nameEn: string;
  nameHi: string;
  price: number;
  baseCost: number;
  priceLabel?: string;
  descriptionEn: string;
  descriptionHi: string;
  turnaroundEn: string;
  isPrescriptionService?: boolean;
  active: boolean;
  partnerShopId?: string;
  partnerShopName?: string;
  approvalStatus?: 'Approved' | 'Pending Review' | 'Rejected';
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  specialty?: string;
  specialties?: string[];
  phone: string;
  area: string;
  pincode?: string;
  pin?: string;
  approvalStatus?: ApprovalStatus;
  isOnline?: boolean;
  active: boolean;
  createdAt?: string;
}

export interface ShopPartner {
  id: string;
  shopName: string;
  ownerName: string;
  mobile: string;
  categoryId: ServiceCategory;
  address: string;
  pincode?: string;
  pin: string;
  commissionPercent: number;
  approvalStatus: ApprovalStatus;
  createdAt: string;
}

export interface BookingServiceLine {
  serviceId: string;
  nameEn: string;
  nameHi: string;
  category: ServiceCategory;
  price: number;
  baseCost?: number;
  priceLabel?: string;
  quantity: number;
  isAddOn?: boolean;
}

export interface BookingRecord {
  id: string; // e.g., QC-1001
  customerName: string;
  mobile: string;
  date: string; // YYYY-MM-DD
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
  cashbackCredited?: boolean;
  referralCode?: string;
  referralType?: 'customer' | 'partner';
  referrerCustomerMobile?: string;
  referrerCustomerName?: string;
  partnerReferralId?: string;
  partnerReferralName?: string;
  partnerCommissionPercent?: number;
  referralRewardCredited?: boolean;
  partnerCommissionSettledAt?: string;
  subtotalAmount?: number;
  patientName?: string;
  patientRelation?: string;
  patientAge?: string;
  patientGender?: CustomerGender;
  paymentMode: PaymentMode;
  upiTransactionId?: string;
  serviceOtp: string; // 4-digit Service Verification OTP
  items: BookingServiceLine[];
  totalAmount: number;
  hasQuoteItem: boolean;
  prescriptionImage?: string; // Data URL
  prescriptionName?: string;
  workProofImage?: string; // Sample vial photo (lab) or After work photo (home tech)
  workProofName?: string;
  workProofUploadedAt?: string;
  beforeWorkImage?: string; // Before work photo for home technicians
  beforeWorkName?: string;
  afterWorkImage?: string; // After work photo for home technicians
  afterWorkName?: string;
  sampleDroppedAtLab?: boolean; // Lab Phlebotomist sample drop checklist toggle
  reportUrl?: string; // Data URL (PDF/Image) or external report URL
  reportName?: string;
  reportUploadedAt?: string;
  customerRating?: number; // 1 to 5 stars
  customerReview?: string;
  ratedAt?: string;
  settledAt?: string; // Timestamp when vendor/staff payout was settled
  settlementId?: string;
  status: BookingStatus;
  staffJobStage?: StaffJobStage;
  onTheWayAt?: string;
  otpVerifiedAt?: string;
  assignedStaffId?: string;
  jobStartedAt?: string;
  partnerShopId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SettlementRecord {
  id: string;
  staffId: string;
  staffName: string;
  staffRole: StaffRole;
  bookingIds: string[];
  jobsCount: number;
  payoutAmount: number;
  settledAt: string;
  note?: string;
}

export interface SmsNotification {
  id: string;
  bookingId: string;
  eventType: SmsEventType;
  recipientType: SmsRecipientType;
  recipientName: string;
  recipientPhone: string;
  message: string;
  sentAt: string;
  channel: 'Automated SMS';
}

export interface SmsAutomationConfig {
  autoOnBooking: boolean;
  autoOnAssign: boolean;
  autoOnStatusChange: boolean;
  includeFastingReminder: boolean;
}

export interface ToastNotice {
  id: string;
  title: string;
  detail?: string;
  tone: 'teal' | 'amber' | 'slate';
}

export type CustomerGender = '' | 'Male' | 'Female' | 'Other';

export function generateCustomerReferralCode(name: string, mobile: string): string {
  const letters = name
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'Q');
  const digits = mobile.replace(/\D/g, '').slice(-4).padStart(4, '0');
  return `${letters}${digits}`;
}

export interface CustomerRecord {
  id: string;
  name: string;
  mobile: string;
  pin?: string;
  referralCode?: string;
  referredByCode?: string;
  age?: string;
  gender?: CustomerGender;
  address: string;
  pincode?: string;
  source: 'Portal' | 'Walk-in / Phone';
  createdAt: string;
}

export interface CustomerProfile {
  name: string;
  mobile: string;
  referralCode?: string;
  referredByCode?: string;
  address: string;
  pincode: string;
  serviceAreaId: string;
  loggedInAt: string;
}

export type PartnerReferralType = 'Doctor / Clinic' | 'Medical Shop' | 'Local Partner';

export interface PartnerReferralCode {
  id: string;
  code: string;
  partnerName: string;
  partnerType: PartnerReferralType;
  contactPhone: string;
  commissionPercent: number;
  active: boolean;
  createdAt: string;
}

export const SERVICE_AREAS = [
  {
    id: 'sultanganj-town',
    labelEn: 'Sultanganj Town (Free Visit)',
    labelHi: 'सुलतानगंज शहर (मुफ्त विजिट)',
    defaultPincode: '813213',
    fee: 0,
    detail: 'Station Rd, Bypass Chowk, Ajgaibinath Mandir, Tilakpur, Murarka College',
  },
  {
    id: 'nearby-villages',
    labelEn: 'Nearby Villages 5–15 km (+₹40 Visit Fee)',
    labelHi: 'आस-पास के गाँव 5–15 किमी (+₹40 विजिट शुल्क)',
    defaultPincode: '813213',
    fee: 40,
    detail: 'Akbar Nagar, Shahkund Rd, Asarganj, Bariarpur, Maheshpur',
  },
] as const;

export const PROMO_CODES: Record<
  string,
  {
    code: string;
    labelEn: string;
    labelHi: string;
    type: 'flat' | 'percent';
    value: number;
    maxDiscount?: number;
    minSubtotal: number;
  }
> = {
  FIRST50: {
    code: 'FIRST50',
    labelEn: '₹50 Off on First Booking',
    labelHi: 'पहली बुकिंग पर ₹50 की छूट',
    type: 'flat',
    value: 50,
    minSubtotal: 100,
  },
  HEALTH100: {
    code: 'HEALTH100',
    labelEn: '₹100 Off on Orders ₹500+',
    labelHi: '₹500+ बुकिंग पर ₹100 की छूट',
    type: 'flat',
    value: 100,
    minSubtotal: 500,
  },
  CARE10: {
    code: 'CARE10',
    labelEn: '10% Off (up to ₹150)',
    labelHi: '10% छूट (अधिकतम ₹150)',
    type: 'percent',
    value: 10,
    maxDiscount: 150,
    minSubtotal: 149,
  },
};

export const TIME_SLOTS = [
  {
    id: 'slot-1',
    value: '6:30 AM–8:30 AM (Fasting)',
    labelEn: '6:30 AM – 8:30 AM',
    labelHi: 'सुबह 6:30 – 8:30 (खाली पेट / Fasting)',
    isFasting: true,
  },
  {
    id: 'slot-2',
    value: '8:30 AM–11:00 AM',
    labelEn: '8:30 AM – 11:00 AM',
    labelHi: 'सुबह 8:30 – 11:00 बजे',
    isFasting: false,
  },
  {
    id: 'slot-3',
    value: '12:00 PM–3:00 PM',
    labelEn: '12:00 PM – 3:00 PM',
    labelHi: 'दोपहर 12:00 – 3:00 बजे',
    isFasting: false,
  },
  {
    id: 'slot-4',
    value: '4:00 PM–7:30 PM',
    labelEn: '4:00 PM – 7:30 PM',
    labelHi: 'शाम 4:00 – 7:30 बजे',
    isFasting: false,
  },
] as const;

export type FamilyRelation =
  | 'Father'
  | 'Mother'
  | 'Spouse'
  | 'Child'
  | 'Sibling'
  | 'Grandparent'
  | 'Other';

export const FAMILY_RELATIONS: FamilyRelation[] = [
  'Father',
  'Mother',
  'Spouse',
  'Child',
  'Sibling',
  'Grandparent',
  'Other',
];

export interface FamilyMember {
  id: string;
  name: string;
  age: string;
  gender: CustomerGender;
  relation: FamilyRelation;
}

export interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  bookingId: string;
  note: string;
  createdAt: string;
}

export interface WalletAccount {
  balance: number;
  transactions: WalletTransaction[];
}

export const EXPRESS_PRIORITY_FEE = 99;
export const WALLET_CASHBACK_AMOUNT = 30;
export const REFERRAL_CASHBACK_AMOUNT = 50;
export const FREE_HOME_VISIT_THRESHOLD = 499;
export const STANDARD_HOME_VISIT_FEE = 40;
export const QUICKCARE_WHATSAPP_NUMBER = '919876543210';
export const QUICKCARE_UPI_ID = 'quickcare.sultanganj@okaxis';
export const QUICKCARE_UPI_NAME = 'QuickCare Services Sultanganj';
export const ADMIN_PIN = '123456';
export const DEFAULT_USER_PIN = '123456';

export function isValidSixDigitPin(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

export function normalizeSixDigitPin(pin?: string, fallback: string = DEFAULT_USER_PIN): string {
  const digits = (pin || '').replace(/\D/g, '');
  if (digits.length === 6) return digits;
  if (digits === '1234' || digits.length === 0) return fallback;
  return digits.padEnd(6, '0').slice(0, 6);
}

export interface PromoCodeConfig {
  code: string;
  labelEn: string;
  labelHi: string;
  type: 'flat' | 'percent';
  value: number;
  maxDiscount?: number;
  minSubtotal: number;
  active: boolean;
}

export interface ServiceAreaConfig {
  id: string;
  labelEn: string;
  labelHi: string;
  defaultPincode: string;
  fee: number;
  detail: string;
  active: boolean;
}

export interface AppSettings {
  adminWhatsappNumber: string;
  upiId: string;
  upiName: string;
  upiQrImage?: string;
  brandLogoImage?: string;
  expressVisitFee: number;
  orderCashbackAmount: number;
  referralCashbackAmount: number;
  freeHomeVisitThreshold: number;
  standardHomeVisitFee: number;
  adminPin: string;
  showApkDownloadButton?: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  adminWhatsappNumber: QUICKCARE_WHATSAPP_NUMBER,
  upiId: QUICKCARE_UPI_ID,
  upiName: QUICKCARE_UPI_NAME,
  expressVisitFee: EXPRESS_PRIORITY_FEE,
  orderCashbackAmount: WALLET_CASHBACK_AMOUNT,
  referralCashbackAmount: REFERRAL_CASHBACK_AMOUNT,
  freeHomeVisitThreshold: FREE_HOME_VISIT_THRESHOLD,
  standardHomeVisitFee: STANDARD_HOME_VISIT_FEE,
  adminPin: ADMIN_PIN,
  showApkDownloadButton: true,
};

export const DEFAULT_PROMO_CODES: PromoCodeConfig[] = Object.values(PROMO_CODES).map((p) => ({
  ...p,
  active: true,
}));

export const DEFAULT_SERVICE_AREAS: ServiceAreaConfig[] = SERVICE_AREAS.map((a) => ({
  ...a,
  active: true,
}));
