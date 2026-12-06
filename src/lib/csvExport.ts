import { calculateBookingProfit } from './profit';
import { BookingRecord, CategoryItem, ServiceItem } from '../types';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBookingsToCsv(
  bookings: BookingRecord[],
  services: ServiceItem[],
  categories: CategoryItem[],
  monthPrefix?: string // e.g., '2026-12' or 'ALL'
): { count: number; filename: string } {
  const filtered =
    monthPrefix && monthPrefix !== 'ALL'
      ? bookings.filter((b) => b.date.startsWith(monthPrefix))
      : bookings;

  const categoryNameMap = new Map<string, string>();
  for (const cat of categories) {
    categoryNameMap.set(cat.id, cat.nameEn);
  }

  const headers = [
    'Date',
    'Booking ID',
    'Customer',
    'Category',
    'Total Price',
    'Vendor Cost',
    'Net Profit',
    'Status',
  ];

  const rows = filtered.map((booking) => {
    const profit = calculateBookingProfit(booking, services);
    const isCancelled = booking.status === 'Cancelled';
    const uniqueCategories = Array.from(
      new Set(
        booking.items.map((item) => categoryNameMap.get(item.category) || item.category)
      )
    ).join(' / ');

    const customerDisplay = booking.patientName
      ? `${booking.customerName} (For: ${booking.patientName})`
      : booking.customerName;

    return [
      booking.date,
      booking.id,
      customerDisplay,
      uniqueCategories || 'General',
      isCancelled ? 0 : booking.totalAmount,
      isCancelled ? 0 : profit.baseCost,
      isCancelled ? 0 : profit.netProfit,
      booking.isExpressUrgent ? `${booking.status} (URGENT 60-Min)` : booking.status,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel opens Unicode / Hindi cleanly
  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const label = monthPrefix && monthPrefix !== 'ALL' ? monthPrefix : 'All_Months';
  const filename = `QuickCare_Monthly_Report_${label}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { count: filtered.length, filename };
}
