import {
  BookingRecord,
  BookingServiceLine,
  PaymentMode,
  QUICKCARE_WHATSAPP_NUMBER,
  ServiceItem,
  ShopPartner,
  StaffMember,
} from '../types';

const MAX_WHATSAPP_IMPORT_LENGTH = 16000;
const MAX_IMPORT_ITEMS = 30;

interface CompactSyncItem {
  id: string;
  en: string;
  hi?: string;
  c?: string;
  p: number;
  bc?: number;
  q: number;
  pl?: string;
}

interface CompactSyncPayload {
  v: 1;
  id: string;
  n: string;
  m: string;
  a: string;
  pc?: string;
  ar?: string;
  d: string;
  ts: string;
  pm: PaymentMode;
  utr?: string;
  otp?: string;
  tot: number;
  sub?: number;
  vf?: number;
  ex?: 1;
  ef?: number;
  cc?: string;
  da?: number;
  wd?: number;
  rc?: string;
  pn?: string;
  pr?: string;
  pa?: string;
  hq?: 1;
  it: CompactSyncItem[];
}

export interface ParsedWhatsAppBooking {
  id: string;
  customerName: string;
  mobile: string;
  address: string;
  pincode: string;
  serviceAreaLabel: string;
  date: string;
  timeSlot: string;
  paymentMode: PaymentMode;
  upiTransactionId?: string;
  serviceOtp: string;
  items: BookingServiceLine[];
  subtotalAmount: number;
  visitFee: number;
  isExpressUrgent: boolean;
  expressFee: number;
  couponCode?: string;
  discountAmount: number;
  walletDiscount: number;
  referralCode?: string;
  patientName?: string;
  patientRelation?: string;
  patientAge?: string;
  totalAmount: number;
  hasQuoteItem: boolean;
}

export type WhatsAppParseResult =
  | {
      ok: true;
      source: 'sync_code' | 'text_fallback';
      data: ParsedWhatsAppBooking;
    }
  | {
      ok: false;
      error: string;
    };

function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(base64: string): string {
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  const padLen = normalized.length % 4 === 0 ? 0 : 4 - (normalized.length % 4);
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function toSafeNumber(value: unknown, fallback = 0, max = 500000): number {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(Math.round(n), max);
}

function normalizePaymentMode(raw: unknown): PaymentMode {
  const text = sanitizeText(raw, 40).toLowerCase();
  if (text.includes('advance')) return 'Advance UPI';
  return 'Cash / UPI on Visit';
}

function normalizeIsoDate(raw: unknown): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  const text = sanitizeText(raw, 40);
  if (!text) return todayIso;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const dd = String(parsed.getDate()).padStart(2, '0');
    if (yyyy >= 2020 && yyyy <= 2100) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return todayIso;
}

function normalizeMobile(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits.slice(0, 10);
}

function generateFallbackOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function encodeBookingSyncTag(booking: BookingRecord): string {
  const payload: CompactSyncPayload = {
    v: 1,
    id: sanitizeText(booking.id, 30),
    n: sanitizeText(booking.customerName, 80),
    m: normalizeMobile(booking.mobile),
    a: sanitizeText(booking.address, 220),
    pc: booking.pincode ? sanitizeText(booking.pincode, 10) : undefined,
    ar: booking.serviceAreaLabel ? sanitizeText(booking.serviceAreaLabel, 80) : undefined,
    d: booking.date,
    ts: sanitizeText(booking.timeSlot, 60),
    pm: booking.paymentMode,
    utr: booking.upiTransactionId ? sanitizeText(booking.upiTransactionId, 40) : undefined,
    otp: booking.serviceOtp ? sanitizeText(booking.serviceOtp, 8) : undefined,
    tot: toSafeNumber(booking.totalAmount),
    sub:
      typeof booking.subtotalAmount === 'number'
        ? toSafeNumber(booking.subtotalAmount)
        : undefined,
    vf: booking.visitFee && booking.visitFee > 0 ? toSafeNumber(booking.visitFee) : undefined,
    ex: booking.isExpressUrgent ? 1 : undefined,
    ef:
      booking.isExpressUrgent && booking.expressFee
        ? toSafeNumber(booking.expressFee)
        : undefined,
    cc: booking.couponCode ? sanitizeText(booking.couponCode, 24) : undefined,
    da:
      booking.discountAmount && booking.discountAmount > 0
        ? toSafeNumber(booking.discountAmount)
        : undefined,
    wd:
      booking.walletDiscount && booking.walletDiscount > 0
        ? toSafeNumber(booking.walletDiscount)
        : undefined,
    rc: booking.referralCode ? sanitizeText(booking.referralCode, 24) : undefined,
    pn: booking.patientName ? sanitizeText(booking.patientName, 80) : undefined,
    pr: booking.patientRelation ? sanitizeText(booking.patientRelation, 30) : undefined,
    pa: booking.patientAge ? sanitizeText(booking.patientAge, 10) : undefined,
    hq: booking.hasQuoteItem ? 1 : undefined,
    it: booking.items.slice(0, MAX_IMPORT_ITEMS).map((item) => ({
      id: sanitizeText(item.serviceId, 50),
      en: sanitizeText(item.nameEn, 80),
      hi: item.nameHi ? sanitizeText(item.nameHi, 80) : undefined,
      c: item.category ? sanitizeText(item.category, 40) : undefined,
      p: toSafeNumber(item.price),
      bc: typeof item.baseCost === 'number' ? toSafeNumber(item.baseCost) : undefined,
      q: Math.max(1, Math.min(20, Math.round(item.quantity || 1))),
      pl: item.priceLabel ? sanitizeText(item.priceLabel, 30) : undefined,
    })),
  };

  return `QC_SYNC:${utf8ToBase64(JSON.stringify(payload))}`;
}

function parseFromSyncTag(
  encoded: string,
  catalogServices: ServiceItem[]
): WhatsAppParseResult | null {
  try {
    const jsonText = base64ToUtf8(encoded);
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const mobile = normalizeMobile(parsed.m ?? parsed.mobile);
    const customerName = sanitizeText(parsed.n ?? parsed.customerName, 80);
    if (mobile.length !== 10 || !customerName) {
      return null;
    }

    const rawItems = Array.isArray(parsed.it ?? parsed.items)
      ? ((parsed.it ?? parsed.items) as Record<string, unknown>[]).slice(0, MAX_IMPORT_ITEMS)
      : [];

    const items: BookingServiceLine[] = rawItems
      .map((rawItem, idx) => {
        if (!rawItem || typeof rawItem !== 'object') return null;
        const serviceId = sanitizeText(rawItem.id ?? rawItem.serviceId, 50);
        const nameEn = sanitizeText(rawItem.en ?? rawItem.nameEn, 80);
        const matched = catalogServices.find(
          (s) =>
            (serviceId && s.id === serviceId) ||
            (nameEn && s.nameEn.toLowerCase() === nameEn.toLowerCase())
        );

        const resolvedNameEn = nameEn || matched?.nameEn || `Service ${idx + 1}`;
        const resolvedNameHi =
          sanitizeText(rawItem.hi ?? rawItem.nameHi, 80) || matched?.nameHi || resolvedNameEn;
        const resolvedCategory =
          sanitizeText(rawItem.c ?? rawItem.category, 40) || matched?.category || 'home-services';
        const price = toSafeNumber(rawItem.p ?? rawItem.price, matched?.price ?? 0);
        const baseCost =
          rawItem.bc !== undefined || rawItem.baseCost !== undefined
            ? toSafeNumber(rawItem.bc ?? rawItem.baseCost, matched?.baseCost ?? 0)
            : matched?.baseCost ?? 0;
        const quantity = Math.max(
          1,
          Math.min(20, toSafeNumber(rawItem.q ?? rawItem.quantity, 1, 20) || 1)
        );
        const priceLabel = sanitizeText(rawItem.pl ?? rawItem.priceLabel, 30) || undefined;

        return {
          serviceId: serviceId || matched?.id || `wa-item-${idx + 1}`,
          nameEn: resolvedNameEn,
          nameHi: resolvedNameHi,
          category: resolvedCategory,
          price,
          baseCost,
          priceLabel,
          quantity,
        } as BookingServiceLine;
      })
      .filter((item): item is BookingServiceLine => item !== null);

    const subtotalFromItems = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const totalAmount = toSafeNumber(parsed.tot ?? parsed.totalAmount, subtotalFromItems);
    const subtotalAmount = toSafeNumber(
      parsed.sub ?? parsed.subtotalAmount,
      subtotalFromItems || totalAmount
    );

    const safeItems: BookingServiceLine[] =
      items.length > 0
        ? items
        : [
            {
              serviceId: 'wa-imported-service',
              nameEn: 'WhatsApp Service Order',
              nameHi: 'व्हाट्सऐप सेवा ऑर्डर',
              category: 'home-services',
              price: totalAmount,
              baseCost: 0,
              quantity: 1,
            },
          ];

    const idRaw = sanitizeText(parsed.id, 30).toUpperCase();
    const id = /^[A-Z0-9-]{3,24}$/.test(idRaw)
      ? idRaw
      : `QC-${Math.floor(2000 + Math.random() * 7999)}`;

    const visitFee = toSafeNumber(parsed.vf ?? parsed.visitFee, 0);
    const isExpressUrgent = parsed.ex === 1 || parsed.isExpressUrgent === true;
    const expressFee = isExpressUrgent ? toSafeNumber(parsed.ef ?? parsed.expressFee, 99) : 0;
    const discountAmount = toSafeNumber(parsed.da ?? parsed.discountAmount, 0);
    const walletDiscount = toSafeNumber(parsed.wd ?? parsed.walletDiscount, 0);
    const otpRaw = sanitizeText(parsed.otp ?? parsed.serviceOtp, 6).replace(/\D/g, '');
    const serviceOtp = otpRaw.length === 4 ? otpRaw : generateFallbackOtp();

    const pincodeRaw = sanitizeText(parsed.pc ?? parsed.pincode, 10).replace(/\D/g, '');
    const pincode = pincodeRaw.length === 6 ? pincodeRaw : '813213';

    return {
      ok: true,
      source: 'sync_code',
      data: {
        id,
        customerName,
        mobile,
        address: sanitizeText(parsed.a ?? parsed.address, 220) || 'Sultanganj',
        pincode,
        serviceAreaLabel:
          sanitizeText(parsed.ar ?? parsed.serviceAreaLabel, 80) ||
          'Sultanganj Town (Free Visit)',
        date: normalizeIsoDate(parsed.d ?? parsed.date),
        timeSlot: sanitizeText(parsed.ts ?? parsed.timeSlot, 60) || 'Morning (9 AM - 12 PM)',
        paymentMode: normalizePaymentMode(parsed.pm ?? parsed.paymentMode),
        upiTransactionId: sanitizeText(parsed.utr ?? parsed.upiTransactionId, 40) || undefined,
        serviceOtp,
        items: safeItems,
        subtotalAmount,
        visitFee,
        isExpressUrgent,
        expressFee,
        couponCode: sanitizeText(parsed.cc ?? parsed.couponCode, 24).toUpperCase() || undefined,
        discountAmount,
        walletDiscount,
        referralCode:
          sanitizeText(parsed.rc ?? parsed.referralCode, 24).toUpperCase() || undefined,
        patientName: sanitizeText(parsed.pn ?? parsed.patientName, 80) || undefined,
        patientRelation: sanitizeText(parsed.pr ?? parsed.patientRelation, 30) || undefined,
        patientAge: sanitizeText(parsed.pa ?? parsed.patientAge, 10) || undefined,
        totalAmount,
        hasQuoteItem: parsed.hq === 1 || safeItems.some((item) => item.price === 0),
      },
    };
  } catch {
    return null;
  }
}

function parseFromReadableText(
  rawText: string,
  catalogServices: ServiceItem[]
): WhatsAppParseResult {
  const idMatch = rawText.match(/\*?Booking\s*ID:\*?\s*([A-Za-z0-9-]{3,24})/i);
  const otpMatch = rawText.match(/\*?(?:Verification\s*)?OTP:\*?\s*(\d{4})/i);
  const nameMatch = rawText.match(/\*?Customer(?:\s*\/\s*नाम)?:\*?\s*(.+)/i);
  const mobileMatch = rawText.match(
    /\*?(?:Mobile|Phone)(?:\s*\/\s*मोबाइल)?:\*?\s*(?:\+?91[\s-]*)?(\d[\d\s-]{8,14})/i
  );
  const dateMatch = rawText.match(/\*?Date(?:\s*\/\s*तारीख)?:\*?\s*(.+)/i);
  const slotMatch = rawText.match(/\*?Time\s*Slot(?:\s*\/\s*समय)?:\*?\s*(.+)/i);
  const areaMatch = rawText.match(/\*?Area(?:\s*\/\s*क्षेत्र)?:\*?\s*(.+)/i);
  const addressMatch = rawText.match(/\*?Address(?:\s*\/\s*पता)?:\*?\s*(.+)/i);
  const paymentMatch = rawText.match(/\*?Payment(?:\s*\/\s*भुगतान)?:\*?\s*(.+)/i);
  const utrMatch = rawText.match(/\*?UPI\s*UTR(?:\s*\/\s*Ref\s*ID)?:\*?\s*([A-Za-z0-9-]{4,40})/i);
  const visitFeeMatch = rawText.match(
    /\*?Visit\s*Fee(?:\s*\/\s*विजिट शुल्क)?:\*?\s*(?:Free|\+?\s*₹?\s*([\d,]+))/i
  );
  const couponMatch = rawText.match(
    /\*?Promo\s*Applied\s*\(([A-Za-z0-9_-]+)\):\*?\s*-?\s*₹?\s*([\d,]+)/i
  );
  const walletMatch = rawText.match(/\*?Wallet\s*Cashback\s*Used:\*?\s*-?\s*₹?\s*([\d,]+)/i);
  const totalMatch = rawText.match(
    /\*?Total(?:\s*Payable)?(?:\s*\/\s*कुल राशि)?:\*?\s*₹?\s*([\d,]+)/i
  );

  const mobile = normalizeMobile(mobileMatch?.[1] ?? '');
  const customerName = sanitizeText((nameMatch?.[1] ?? '').replace(/\*+/g, ''), 80);

  if (mobile.length !== 10 || !customerName) {
    return {
      ok: false,
      error:
        'Could not detect a valid QC_SYNC code or Customer Name + 10-digit Mobile number. Please paste the complete WhatsApp booking message.',
    };
  }

  const lines = rawText.split(/\r?\n/);
  const items: BookingServiceLine[] = [];
  const itemRegex = /^\s*\d+\.\s+(.+?)\s+[—–-]\s+(.+)$/;

  for (const line of lines) {
    if (items.length >= MAX_IMPORT_ITEMS) break;
    const match = line.match(itemRegex);
    if (!match) continue;

    let rawLabel = sanitizeText(match[1], 140);
    const rawPricePart = sanitizeText(match[2], 40);

    let quantity = 1;
    const qtyMatch = rawLabel.match(/\s+x(\d{1,2})$/i);
    if (qtyMatch) {
      quantity = Math.max(1, Math.min(20, parseInt(qtyMatch[1], 10) || 1));
      rawLabel = rawLabel.replace(/\s+x\d{1,2}$/i, '').trim();
    }

    let nameEn = rawLabel;
    let nameHi = rawLabel;
    const parenMatch = rawLabel.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (parenMatch) {
      nameEn = sanitizeText(parenMatch[1], 80);
      nameHi = sanitizeText(parenMatch[2], 80);
    }

    const priceDigits = rawPricePart.match(/₹?\s*([\d,]+)/);
    const lineTotal = priceDigits ? toSafeNumber(priceDigits[1], 0) : 0;
    const unitPrice = quantity > 1 && lineTotal > 0 ? Math.round(lineTotal / quantity) : lineTotal;

    const matched = catalogServices.find(
      (s) =>
        s.nameEn.toLowerCase() === nameEn.toLowerCase() ||
        nameEn.toLowerCase().includes(s.nameEn.toLowerCase()) ||
        s.nameEn.toLowerCase().includes(nameEn.toLowerCase())
    );

    items.push({
      serviceId: matched?.id || `wa-item-${items.length + 1}`,
      nameEn: matched?.nameEn || nameEn,
      nameHi: matched?.nameHi || nameHi,
      category: matched?.category || 'home-services',
      price: unitPrice || matched?.price || 0,
      baseCost: matched?.baseCost ?? 0,
      priceLabel: lineTotal === 0 && rawPricePart ? rawPricePart : undefined,
      quantity,
    });
  }

  const subtotalFromItems = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalAmount = totalMatch
    ? toSafeNumber(totalMatch[1], subtotalFromItems)
    : subtotalFromItems;

  const safeItems: BookingServiceLine[] =
    items.length > 0
      ? items
      : [
          {
            serviceId: 'wa-imported-service',
            nameEn: 'WhatsApp Service Order',
            nameHi: 'व्हाट्सऐप सेवा ऑर्डर',
            category: 'home-services',
            price: totalAmount,
            baseCost: 0,
            quantity: 1,
          },
        ];

  const address = sanitizeText((addressMatch?.[1] ?? '').replace(/\*+/g, ''), 220) || 'Sultanganj';
  const areaRaw = sanitizeText((areaMatch?.[1] ?? '').replace(/\*+/g, ''), 80);
  const pinMatch = (areaRaw + ' ' + address).match(/\b(\d{6})\b/);
  const pincode = pinMatch ? pinMatch[1] : '813213';
  const serviceAreaLabel =
    areaRaw.replace(/\(\d{6}\)/, '').trim() || 'Sultanganj Town (Free Visit)';

  const id = idMatch
    ? sanitizeText(idMatch[1], 24).toUpperCase()
    : `QC-${Math.floor(2000 + Math.random() * 7999)}`;

  const isExpressUrgent = /URGENT\s*60-MIN|Express\s*60-Min/i.test(rawText);
  const expressFee = isExpressUrgent ? 99 : 0;
  const visitFee = visitFeeMatch?.[1] ? toSafeNumber(visitFeeMatch[1], 0) : 0;
  const couponCode = couponMatch?.[1] ? sanitizeText(couponMatch[1], 24).toUpperCase() : undefined;
  const discountAmount = couponMatch?.[2] ? toSafeNumber(couponMatch[2], 0) : 0;
  const walletDiscount = walletMatch?.[1] ? toSafeNumber(walletMatch[1], 0) : 0;

  return {
    ok: true,
    source: 'text_fallback',
    data: {
      id,
      customerName,
      mobile,
      address,
      pincode,
      serviceAreaLabel,
      date: normalizeIsoDate(dateMatch?.[1]),
      timeSlot:
        sanitizeText((slotMatch?.[1] ?? '').replace(/\*+/g, ''), 60) || 'Morning (9 AM - 12 PM)',
      paymentMode: normalizePaymentMode(paymentMatch?.[1]),
      upiTransactionId: utrMatch?.[1] ? sanitizeText(utrMatch[1], 40) : undefined,
      serviceOtp: otpMatch?.[1] || generateFallbackOtp(),
      items: safeItems,
      subtotalAmount: subtotalFromItems || totalAmount,
      visitFee,
      isExpressUrgent,
      expressFee,
      couponCode,
      discountAmount,
      walletDiscount,
      totalAmount,
      hasQuoteItem:
        /Quote on Call/i.test(rawText) || safeItems.some((item) => item.price === 0),
    },
  };
}

export function parseWhatsAppBookingMessage(
  rawText: string,
  catalogServices: ServiceItem[]
): WhatsAppParseResult {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste a WhatsApp booking message first.' };
  }
  if (trimmed.length > MAX_WHATSAPP_IMPORT_LENGTH) {
    return {
      ok: false,
      error: 'Pasted message is too large. Please paste a single WhatsApp booking message.',
    };
  }

  const syncMatch = trimmed.match(/QC_SYNC:\s*([A-Za-z0-9+/=_-]{16,})/);
  if (syncMatch?.[1]) {
    const syncResult = parseFromSyncTag(syncMatch[1], catalogServices);
    if (syncResult) {
      return syncResult;
    }
  }

  return parseFromReadableText(trimmed, catalogServices);
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function buildWhatsAppBookingMessage(booking: BookingRecord): string {
  const itemLines = booking.items
    .map((item, idx) => {
      const qtySuffix = item.quantity > 1 ? ` x${item.quantity}` : '';
      const priceText =
        item.price === 0 && item.priceLabel
          ? item.priceLabel
          : formatINR(item.price * item.quantity);
      return `${idx + 1}. ${item.nameEn} (${item.nameHi})${qtySuffix} — ${priceText}`;
    })
    .join('\n');

  const totalText = booking.hasQuoteItem
    ? `${formatINR(booking.totalAmount)} + Quote on Call`
    : formatINR(booking.totalAmount);

  const areaLine = booking.serviceAreaLabel
    ? `*Area / क्षेत्र:* ${booking.serviceAreaLabel}${
        booking.pincode ? ` (${booking.pincode})` : ''
      }`
    : null;

  const visitFeeLine =
    booking.visitFee && booking.visitFee > 0
      ? `*Visit Fee / विजिट शुल्क:* +${formatINR(booking.visitFee)}`
      : `*Visit Fee / विजिट शुल्क:* Free`;

  const expressLine = booking.isExpressUrgent
    ? `*Priority / प्राथमिकता:* ⚡ URGENT — Express 60-Min Visit (+${formatINR(booking.expressFee || 99)})`
    : null;

  const patientLine = booking.patientName
    ? `*Booking For / मरीज़:* ${booking.patientName}${
        booking.patientRelation ? ` (${booking.patientRelation})` : ''
      }${booking.patientAge ? `, ${booking.patientAge}y` : ''}`
    : null;

  const couponLine =
    booking.couponCode && booking.discountAmount
      ? `*Promo Applied (${booking.couponCode}):* -${formatINR(booking.discountAmount)}`
      : null;

  const walletLine =
    booking.walletDiscount && booking.walletDiscount > 0
      ? `*Wallet Cashback Used:* -${formatINR(booking.walletDiscount)}`
      : null;

  const upiLine =
    booking.paymentMode === 'Advance UPI' && booking.upiTransactionId
      ? `*UPI UTR / Ref ID:* ${booking.upiTransactionId}`
      : null;

  const rxLine = booking.prescriptionImage
    ? `*Prescription / पर्चा:* Attached in QuickCare Portal (${booking.prescriptionName || 'Image uploaded'})`
    : null;

  const syncTag = encodeBookingSyncTag(booking);

  return [
    `*QuickCare Services — Sultanganj*`,
    booking.isExpressUrgent
      ? `⚡ URGENT 60-MIN PRIORITY BOOKING / त्वरित बुकिंग`
      : `नई बुकिंग / New Service Booking`,
    `━━━━━━━━━━━━━━━━━━`,
    `*Booking ID:* ${booking.id}`,
    `*Verification OTP:* ${booking.serviceOtp}`,
    `*Customer / नाम:* ${booking.customerName}`,
    patientLine,
    `*Mobile / मोबाइल:* +91 ${booking.mobile}`,
    `*Date / तारीख:* ${formatDisplayDate(booking.date)}`,
    `*Time Slot / समय:* ${booking.timeSlot}`,
    expressLine,
    areaLine,
    `*Address / पता:* ${booking.address}`,
    `*Payment / भुगतान:* ${booking.paymentMode}`,
    upiLine,
    ``,
    `*Selected Services / चुनी गई सेवाएं:*`,
    itemLines,
    rxLine,
    `━━━━━━━━━━━━━━━━━━`,
    visitFeeLine,
    couponLine,
    walletLine,
    `*Total Payable / कुल राशि:* ${totalText}`,
    ``,
    `कृपया बुकिंग कन्फर्म करें। धन्यवाद!`,
    syncTag,
  ]
    .filter((line): line is string => line !== null && line !== undefined)
    .join('\n');
}

export function buildWhatsAppBookingUrl(
  booking: BookingRecord,
  whatsappNumber?: string
): string {
  const text = buildWhatsAppBookingMessage(booking);
  const raw = (whatsappNumber || QUICKCARE_WHATSAPP_NUMBER).replace(/\D/g, '');
  const fullNumber = raw.length === 10 ? `91${raw}` : raw || QUICKCARE_WHATSAPP_NUMBER;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
}

export function buildShopDispatchWhatsAppUrl(
  booking: BookingRecord,
  shop: ShopPartner
): string {
  const cleanPhone = shop.mobile.replace(/\D/g, '');
  const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const servicesList = booking.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.nameEn}${item.quantity > 1 ? ` x${item.quantity}` : ''}`
    )
    .join('\n');

  const message = [
    booking.isExpressUrgent
      ? `*⚡ URGENT SHOP ORDER — ${booking.id}*`
      : `*QuickCare Partner Order — ${booking.id}*`,
    `नमस्ते ${shop.ownerName} (${shop.shopName}), नया ऑर्डर अलॉट हुआ है:`,
    `━━━━━━━━━━━━━━━━━━`,
    `*Customer / ग्राहक:* ${booking.customerName}`,
    `*Phone / मोबाइल:* +91 ${booking.mobile}`,
    `*Date & Slot:* ${formatDisplayDate(booking.date)} | ${booking.timeSlot}`,
    `*Address / पता:* ${booking.address}`,
    ``,
    `*Services:*`,
    servicesList,
    `━━━━━━━━━━━━━━━━━━`,
    `*Total Payable:* ${formatINR(booking.totalAmount)} (${booking.paymentMode})`,
    `*Verification OTP:* Ask customer for 4-digit OTP on completion.`,
  ].join('\n');

  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

export function buildStaffDispatchWhatsAppUrl(
  booking: BookingRecord,
  staff: StaffMember
): string {
  const cleanPhone = staff.phone.replace(/\D/g, '');
  const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const servicesList = booking.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.nameEn}${item.quantity > 1 ? ` x${item.quantity}` : ''}`
    )
    .join('\n');

  const paymentSummary =
    booking.paymentMode === 'Advance UPI'
      ? `Advance UPI Paid${booking.upiTransactionId ? ` (UTR: ${booking.upiTransactionId})` : ''}`
      : `Collect ${formatINR(booking.totalAmount)} (Cash / UPI on Visit)`;

  const message = [
    booking.isExpressUrgent
      ? `*⚡ URGENT 60-MIN DISPATCH — ${booking.id}*`
      : `*QuickCare Job Dispatch — ${booking.id}*`,
    `नमस्ते ${staff.name} (${staff.role}), नई ड्यूटी अलॉट हुई है:`,
    `━━━━━━━━━━━━━━━━━━`,
    `*Customer / मरीज़:* ${booking.customerName}${
      booking.patientName ? ` (For: ${booking.patientName} - ${booking.patientRelation || 'Family'})` : ''
    }`,
    `*Phone / मोबाइल:* +91 ${booking.mobile}`,
    `*Date & Slot:* ${formatDisplayDate(booking.date)} | ${booking.timeSlot}`,
    booking.isExpressUrgent ? `*PRIORITY:* ⚡ Express 60-Minute Arrival Required` : null,
    booking.serviceAreaLabel ? `*Area:* ${booking.serviceAreaLabel}` : null,
    `*Address / पता:* ${booking.address}`,
    ``,
    `*Services / कार्य:*`,
    servicesList,
    `━━━━━━━━━━━━━━━━━━`,
    `*Payment:* ${paymentSummary}`,
    `*Action:* Upload Work/Sample Photo & verify 4-digit Service OTP before completion.`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

function toIndianWhatsAppPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  return clean.length === 10 ? `91${clean}` : clean;
}

export function buildCustomerAssignedWhatsAppUrl(
  booking: BookingRecord,
  staff?: StaffMember
): string {
  const phone = toIndianWhatsAppPhone(booking.mobile);
  const staffLine = staff
    ? `*Assigned ${staff.role} / नियुक्त कर्मी:* ${staff.name}\n*Staff Phone / मोबाइल:* +91 ${staff.phone}`
    : `*Status:* Technician / Phlebotomist Assigned`;

  const message = [
    `*QuickCare Services — Booking Assigned (${booking.id})*`,
    `नमस्ते ${booking.customerName}, आपकी बुकिंग के लिए स्टाफ नियुक्त हो गया है:`,
    `━━━━━━━━━━━━━━━━━━`,
    staffLine,
    `*Visit Date & Slot / समय:* ${formatDisplayDate(booking.date)} | ${booking.timeSlot}`,
    `*Address / पता:* ${booking.address}`,
    `*4-Digit Verification OTP / सेवा ओटीपी:* *${booking.serviceOtp}*`,
    `━━━━━━━━━━━━━━━━━━`,
    `कृपया कर्मी के आने पर यह 4 अंकों का OTP साझा करें।`,
    `Thank you for choosing QuickCare Services, Sultanganj!`,
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildCustomerCompletedWhatsAppUrl(booking: BookingRecord): string {
  const phone = toIndianWhatsAppPhone(booking.mobile);
  const hasExternalLink = Boolean(
    booking.reportUrl && /^https?:\/\//i.test(booking.reportUrl)
  );
  const reportSection = hasExternalLink
    ? `*Lab Report / Invoice Link:* ${booking.reportUrl}`
    : booking.reportUrl
    ? `*Lab Report Ready / रिपोर्ट तैयार:* ${booking.reportName || 'PDF Report'} — Login to QuickCare "My Account" with ${booking.mobile} to download your PDF report & digital invoice.`
    : `*Digital Invoice Ready:* Login to QuickCare "My Account" with mobile ${booking.mobile} to view/download your receipt.`;

  const servicesSummary = booking.items.map((i) => i.nameEn).join(', ');

  const message = [
    `*QuickCare Services — Service Completed (${booking.id})*`,
    `नमस्ते ${booking.customerName}, QuickCare चुनने के लिए हार्दिक धन्यवाद!`,
    `━━━━━━━━━━━━━━━━━━`,
    `*Completed Services:* ${servicesSummary}`,
    `*Amount Paid / कुल राशि:* ${formatINR(booking.totalAmount)} (${booking.paymentMode})`,
    reportSection,
    `━━━━━━━━━━━━━━━━━━`,
    `*Feedback Request / आपका अनुभव:*`,
    `कृपया हमारी सेवा को 1 से 5 स्टार में रेट करें और अपना सुझाव व्हाट्सऐप पर भेजें।`,
    `— Team QuickCare Services, Sultanganj`,
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildCustomerAutoWhatsAppUrl(
  booking: BookingRecord,
  staff?: StaffMember
): string {
  if (booking.status === 'Assigned') {
    return buildCustomerAssignedWhatsAppUrl(booking, staff);
  }
  if (booking.status === 'Completed') {
    return buildCustomerCompletedWhatsAppUrl(booking);
  }
  const phone = toIndianWhatsAppPhone(booking.mobile);
  const message =
    booking.status === 'Cancelled'
      ? `*QuickCare Services (${booking.id})*\nनमस्ते ${booking.customerName}, आपकी बुकिंग रद्द (Cancelled) कर दी गई है। पुनः बुकिंग के लिए संपर्क करें।`
      : `*QuickCare Services — Booking Confirmed (${booking.id})*\nनमस्ते ${booking.customerName}, आपकी बुकिंग (${formatDisplayDate(booking.date)}, ${booking.timeSlot}) दर्ज हो गई है।\n*Total:* ${formatINR(booking.totalAmount)} | *Service OTP:* *${booking.serviceOtp}*\nहमारी टीम जल्द स्टाफ अलॉट करेगी।`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
