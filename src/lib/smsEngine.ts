import {
  BookingRecord,
  BookingStatus,
  SmsAutomationConfig,
  SmsEventType,
  SmsNotification,
  StaffMember,
} from '../types';
import { formatDisplayDate, formatINR } from './whatsapp';

function makeSmsId(): string {
  return `sms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function summarizeServices(booking: BookingRecord): string {
  return booking.items
    .map((item) => (item.quantity > 1 ? `${item.nameEn} x${item.quantity}` : item.nameEn))
    .join(', ');
}

export function buildSmsDeepLink(phone: string, body: string): string {
  const cleanPhone = phone.replace(/\D/g, '');
  const fullPhone = cleanPhone.length === 10 ? `+91${cleanPhone}` : cleanPhone;
  return `sms:${fullPhone}?body=${encodeURIComponent(body)}`;
}

export function createBookingCreatedSms(
  booking: BookingRecord,
  config: SmsAutomationConfig
): SmsNotification[] {
  if (!config.autoOnBooking) return [];
  const now = new Date().toISOString();
  const isFasting = booking.timeSlot.toLowerCase().includes('fasting');
  const fastingNote =
    isFasting && config.includeFastingReminder
      ? ' कृपया सैंपल के लिए 8–10 घंटे खाली पेट रहें।'
      : '';
  const totalText = booking.hasQuoteItem
    ? `${formatINR(booking.totalAmount)} + Quote`
    : formatINR(booking.totalAmount);

  return [
    {
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Booking Confirmed',
      recipientType: 'Customer',
      recipientName: booking.customerName,
      recipientPhone: booking.mobile,
      message: `QuickCare Services: नमस्ते ${booking.customerName}, आपकी बुकिंग ${booking.id} (${formatDisplayDate(booking.date)}, ${booking.timeSlot}) कन्फर्म हो गई है। Total: ${totalText}. Service OTP: ${booking.serviceOtp}.${fastingNote}`,
      sentAt: now,
      channel: 'Automated SMS',
    },
  ];
}

export function createReportUploadedSms(
  booking: BookingRecord,
  reportName: string
): SmsNotification[] {
  return [
    {
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Report Uploaded',
      recipientType: 'Customer',
      recipientName: booking.customerName,
      recipientPhone: booking.mobile,
      message: `QuickCare Services [${booking.id}]: आपकी रिपोर्ट / इनवॉइस (${reportName}) अपलोड हो गई है। QuickCare ऐप के "My Bookings & Reports" में मोबाइल नंबर ${booking.mobile} डालकर डाउनलोड करें।`,
      sentAt: new Date().toISOString(),
      channel: 'Automated SMS',
    },
  ];
}

export function createStaffAssignedSms(
  booking: BookingRecord,
  staff: StaffMember,
  config: SmsAutomationConfig
): SmsNotification[] {
  if (!config.autoOnAssign) return [];
  const now = new Date().toISOString();
  const isFasting = booking.timeSlot.toLowerCase().includes('fasting');
  const fastingHint =
    isFasting && config.includeFastingReminder ? ' कृपया खाली पेट रहें।' : '';
  const servicesList = summarizeServices(booking);

  return [
    {
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Staff Assigned',
      recipientType: 'Customer',
      recipientName: booking.customerName,
      recipientPhone: booking.mobile,
      message: `QuickCare Services [${booking.id}]: ${staff.role} ${staff.name} (${staff.phone}) आपके पते पर ${formatDisplayDate(booking.date)} (${booking.timeSlot}) को विजिट करेंगे।${fastingHint}`,
      sentAt: now,
      channel: 'Automated SMS',
    },
    {
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Staff Assigned',
      recipientType: 'Staff',
      recipientName: staff.name,
      recipientPhone: staff.phone,
      message: `QuickCare Dispatch [${booking.id}]: Customer ${booking.customerName} (${booking.mobile}) | ${booking.address} | Slot: ${formatDisplayDate(booking.date)}, ${booking.timeSlot} | Services: ${servicesList} (${formatINR(booking.totalAmount)}).`,
      sentAt: now,
      channel: 'Automated SMS',
    },
  ];
}

export function createStatusUpdateSms(
  booking: BookingRecord,
  newStatus: BookingStatus,
  staff: StaffMember | undefined,
  config: SmsAutomationConfig
): SmsNotification[] {
  if (!config.autoOnStatusChange) return [];
  const now = new Date().toISOString();
  const notifications: SmsNotification[] = [];

  let eventType: SmsEventType = 'Status Update';
  let customerMsg = '';
  let staffMsg = '';

  if (newStatus === 'Completed') {
    eventType = 'Completed';
    const hasLab = booking.items.some((i) => i.category === 'health');
    customerMsg = `QuickCare Services [${booking.id}]: आपकी सेवा पूर्ण (Completed) हो गई है। Total: ${formatINR(booking.totalAmount)}. ${
      hasLab
        ? 'आपकी लैब रिपोर्ट जल्द WhatsApp पर भेजी जाएगी।'
        : 'QuickCare चुनने के लिए धन्यवाद!'
    }`;
    staffMsg = `QuickCare Update [${booking.id}]: Job marked Completed for ${booking.customerName}. Payment mode: ${booking.paymentMode} (${formatINR(booking.totalAmount)}).`;
  } else if (newStatus === 'Cancelled') {
    eventType = 'Cancelled';
    customerMsg = `QuickCare Services [${booking.id}]: आपकी बुकिंग रद्द (Cancelled) कर दी गई है। नई बुकिंग के लिए QuickCare पोर्टल या 9876543210 पर संपर्क करें।`;
    staffMsg = `QuickCare Alert [${booking.id}]: Visit for ${booking.customerName} (${booking.timeSlot}) has been Cancelled. Do not proceed.`;
  } else if (newStatus === 'Assigned' && staff) {
    return createStaffAssignedSms(booking, staff, config);
  } else {
    customerMsg = `QuickCare Services [${booking.id}]: आपकी बुकिंग का स्टेटस अब "${newStatus}" है। Slot: ${formatDisplayDate(booking.date)}, ${booking.timeSlot}.`;
    staffMsg = `QuickCare Update [${booking.id}]: Status changed to ${newStatus} for ${booking.customerName} (${booking.timeSlot}).`;
  }

  notifications.push({
    id: makeSmsId(),
    bookingId: booking.id,
    eventType,
    recipientType: 'Customer',
    recipientName: booking.customerName,
    recipientPhone: booking.mobile,
    message: customerMsg,
    sentAt: now,
    channel: 'Automated SMS',
  });

  if (staff) {
    notifications.push({
      id: makeSmsId(),
      bookingId: booking.id,
      eventType,
      recipientType: 'Staff',
      recipientName: staff.name,
      recipientPhone: staff.phone,
      message: staffMsg,
      sentAt: now,
      channel: 'Automated SMS',
    });
  }

  return notifications;
}

export function createReminderSms(
  booking: BookingRecord,
  staff: StaffMember | undefined,
  config: SmsAutomationConfig
): SmsNotification[] {
  const now = new Date().toISOString();
  const isFasting = booking.timeSlot.toLowerCase().includes('fasting');
  const fastingNote =
    isFasting && config.includeFastingReminder
      ? ' सैंपल से पहले पानी के अलावा कुछ न खाएं (Fasting)।'
      : '';

  const staffLine = staff
    ? ` Assigned ${staff.role}: ${staff.name} (${staff.phone}).`
    : ' हमारी टीम जल्द स्टाफ अलॉट करेगी।';

  const notifications: SmsNotification[] = [
    {
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Appointment Reminder',
      recipientType: 'Customer',
      recipientName: booking.customerName,
      recipientPhone: booking.mobile,
      message: `QuickCare Reminder [${booking.id}]: आपकी बुकिंग ${formatDisplayDate(booking.date)} को ${booking.timeSlot} पर निर्धारित है।${staffLine}${fastingNote}`,
      sentAt: now,
      channel: 'Automated SMS',
    },
  ];

  if (staff) {
    notifications.push({
      id: makeSmsId(),
      bookingId: booking.id,
      eventType: 'Appointment Reminder',
      recipientType: 'Staff',
      recipientName: staff.name,
      recipientPhone: staff.phone,
      message: `QuickCare Reminder [${booking.id}]: Upcoming visit — ${booking.customerName} (${booking.mobile}) at ${booking.address} | Slot: ${formatDisplayDate(booking.date)}, ${booking.timeSlot}.`,
      sentAt: now,
      channel: 'Automated SMS',
    });
  }

  return notifications;
}
