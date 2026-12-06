import { BookingRecord, ServiceItem } from '../types';

export interface ProfitMetrics {
  revenue: number;
  baseCost: number;
  netProfit: number;
  marginPercent: number;
}

export function calculateServiceProfit(
  customerPrice: number,
  baseCost: number
): ProfitMetrics {
  const safePrice = Math.max(0, Number.isFinite(customerPrice) ? customerPrice : 0);
  const safeCost = Math.max(0, Number.isFinite(baseCost) ? baseCost : 0);
  const netProfit = safePrice - safeCost;
  const marginPercent = safePrice > 0 ? (netProfit / safePrice) * 100 : 0;

  return {
    revenue: safePrice,
    baseCost: safeCost,
    netProfit,
    marginPercent,
  };
}

export function calculateBookingProfit(
  booking: BookingRecord,
  services: ServiceItem[]
): ProfitMetrics {
  let itemsRevenue = 0;
  let baseCost = 0;

  for (const line of booking.items) {
    const lineRevenue = line.price * line.quantity;
    const resolvedUnitCost =
      typeof line.baseCost === 'number'
        ? line.baseCost
        : services.find((s) => s.id === line.serviceId)?.baseCost ?? 0;
    itemsRevenue += lineRevenue;
    baseCost += resolvedUnitCost * line.quantity;
  }

  const visitFee = booking.visitFee ?? 0;
  const expressFee = booking.expressFee ?? 0;
  const discount = booking.discountAmount ?? 0;
  const walletDiscount = booking.walletDiscount ?? 0;
  const revenue = Math.max(0, itemsRevenue + visitFee + expressFee - discount - walletDiscount);
  const netProfit = revenue - baseCost;
  const marginPercent = revenue > 0 ? (netProfit / revenue) * 100 : 0;

  return {
    revenue,
    baseCost,
    netProfit,
    marginPercent,
  };
}

export function formatMarginPercent(marginPercent: number): string {
  if (!Number.isFinite(marginPercent)) return '0%';
  const rounded = Math.round(marginPercent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}
