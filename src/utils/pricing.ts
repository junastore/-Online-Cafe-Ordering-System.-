import type {
  CartItem,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PromoCode,
  SalesReport,
  SalesReportBucket,
  SizeOption,
} from '../types/cafe';
import { ORDER_STATUS_LABELS, ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS } from '../types/cafe';

export const DEFAULT_DELIVERY_FEE = 12000;
export const FREE_DELIVERY_THRESHOLD = 100000;

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return 'Rp' + safe.toLocaleString('id-ID');
}

export function getSizeDelta(size: SizeOption): number {
  switch (size) {
    case 'Medium':
      return 4000;
    case 'Large':
      return 8000;
    case 'Small':
    default:
      return 0;
  }
}

export function calculateUnitPrice(
  basePrice: number,
  size: SizeOption,
  allowSize: boolean
): number {
  const base = Math.max(0, Math.round(basePrice));
  return allowSize ? base + getSizeDelta(size) : base;
}

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  promoError: string | null;
  appliedPromoCode: string | null;
}

export function evaluatePromoDiscount(
  promo: PromoCode | null | undefined,
  subtotal: number,
  baseDeliveryFee: number,
  nowMs: number = Date.now()
): { discountAmount: number; waivedDelivery: boolean; error: string | null } {
  if (!promo) {
    return { discountAmount: 0, waivedDelivery: false, error: null };
  }
  if (!promo.active) {
    return { discountAmount: 0, waivedDelivery: false, error: 'Kode promo sedang tidak aktif.' };
  }
  const expiresMs = Date.parse(promo.expiresAt);
  if (Number.isFinite(expiresMs) && expiresMs < nowMs) {
    return { discountAmount: 0, waivedDelivery: false, error: 'Kode promo sudah kedaluwarsa.' };
  }
  if (subtotal < promo.minSubtotal) {
    return {
      discountAmount: 0,
      waivedDelivery: false,
      error: `Minimal belanja ${formatRupiah(promo.minSubtotal)} untuk kode ${promo.code}.`,
    };
  }

  if (promo.discountType === 'free_delivery') {
    if (baseDeliveryFee <= 0) {
      return {
        discountAmount: 0,
        waivedDelivery: false,
        error: 'Kode gratis ongkir hanya berlaku untuk pesanan Delivery.',
      };
    }
    return { discountAmount: baseDeliveryFee, waivedDelivery: true, error: null };
  }

  if (promo.discountType === 'percent') {
    const raw = Math.round((subtotal * promo.discountValue) / 100);
    const capped = promo.maxDiscount > 0 ? Math.min(raw, promo.maxDiscount) : raw;
    return {
      discountAmount: Math.min(capped, subtotal),
      waivedDelivery: false,
      error: null,
    };
  }

  return {
    discountAmount: Math.min(Math.max(0, Math.round(promo.discountValue)), subtotal),
    waivedDelivery: false,
    error: null,
  };
}

export function calculateCartTotals(
  items: Pick<CartItem, 'unitPrice' | 'quantity'>[],
  promo: PromoCode | null | undefined,
  orderType: OrderType,
  nowMs: number = Date.now()
): CartTotals {
  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.quantity),
    0
  );
  const rawDeliveryFee =
    orderType === 'delivery' && subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD
      ? DEFAULT_DELIVERY_FEE
      : 0;

  const evaluated = evaluatePromoDiscount(promo, subtotal, rawDeliveryFee, nowMs);
  if (evaluated.error) {
    return {
      subtotal,
      discountAmount: 0,
      deliveryFee: rawDeliveryFee,
      totalAmount: subtotal + rawDeliveryFee,
      promoError: evaluated.error,
      appliedPromoCode: null,
    };
  }

  const deliveryFee = evaluated.waivedDelivery ? 0 : rawDeliveryFee;
  const itemDiscount = evaluated.waivedDelivery ? 0 : evaluated.discountAmount;
  const totalAmount = Math.max(0, subtotal - itemDiscount + deliveryFee);

  return {
    subtotal,
    discountAmount: evaluated.discountAmount,
    deliveryFee,
    totalAmount,
    promoError: null,
    appliedPromoCode: promo ? promo.code : null,
  };
}

export interface CheckoutInput {
  customerName: string;
  whatsapp: string;
  orderType: OrderType;
  tableNumber: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export function validateCheckoutInput(
  input: CheckoutInput
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.customerName || input.customerName.trim().length < 2) {
    errors.customerName = 'Nama lengkap minimal 2 karakter.';
  }
  const digits = normalizeWhatsappNumber(input.whatsapp || '');
  if (digits.length < 9 || digits.length > 16) {
    errors.whatsapp = 'Nomor WhatsApp tidak valid (contoh: 081234567890).';
  }
  if (input.orderType === 'dine_in' && (!input.tableNumber || input.tableNumber.trim().length < 1)) {
    errors.tableNumber = 'Nomor meja wajib diisi untuk Dine In.';
  }
  if (
    input.orderType === 'delivery' &&
    (!input.deliveryAddress || input.deliveryAddress.trim().length < 8)
  ) {
    errors.deliveryAddress = 'Alamat pengiriman lengkap wajib diisi untuk Delivery.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function getRelevantStatusFlow(orderType: OrderType): OrderStatus[] {
  if (orderType === 'delivery') {
    return [
      'waiting_confirmation',
      'accepted',
      'processing',
      'preparing',
      'out_for_delivery',
      'completed',
    ];
  }
  return [
    'waiting_confirmation',
    'accepted',
    'processing',
    'preparing',
    'ready_for_pickup',
    'completed',
  ];
}

export function getNextOrderStatus(
  current: OrderStatus,
  orderType: OrderType
): OrderStatus | null {
  const flow = getRelevantStatusFlow(orderType);
  const idx = flow.indexOf(current);
  if (idx === -1 || idx >= flow.length - 1) return null;
  return flow[idx + 1];
}

export function buildWhatsAppOrderUrl(order: Order, cafePhone: string): string {
  const safeCafePhone = normalizeWhatsappNumber(cafePhone);
  const lines = [
    `Halo Kala & Kopi, saya ingin konfirmasi pesanan:`,
    ``,
    `No. Pesanan: ${order.orderNumber}`,
    `Nama: ${order.customerName}`,
    `Layanan: ${ORDER_TYPE_LABELS[order.orderType]}`,
    order.orderType === 'dine_in' && order.tableNumber ? `Meja: ${order.tableNumber}` : null,
    order.orderType === 'delivery' && order.deliveryAddress
      ? `Alamat: ${order.deliveryAddress}`
      : null,
    `Pembayaran: ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`,
    `Status: ${ORDER_STATUS_LABELS[order.orderStatus]}`,
    ``,
    `Rincian Menu:`,
    ...order.items.map(
      (item) =>
        `- ${item.quantity}x ${item.name} (${item.size}) — ${formatRupiah(item.lineTotal)}`
    ),
    ``,
    order.discountAmount > 0 ? `Diskon: -${formatRupiah(order.discountAmount)}` : null,
    order.deliveryFee > 0 ? `Ongkos Kirim: ${formatRupiah(order.deliveryFee)}` : null,
    `Total: ${formatRupiah(order.totalAmount)}`,
    order.notes ? `Catatan: ${order.notes}` : null,
  ].filter(Boolean);

  return `https://wa.me/${safeCafePhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function sanitizeImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function aggregateSalesReport(
  orders: Order[],
  period: 'daily' | 'weekly' | 'monthly'
): SalesReport {
  const map = new Map<string, SalesReportBucket>();
  const validOrders = orders.filter((o) => o.paymentStatus !== 'failed');

  for (const order of validOrders) {
    const dt = new Date(order.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    let key = '';
    if (period === 'daily') {
      key = dt.toISOString().slice(0, 10);
    } else if (period === 'monthly') {
      key = dt.toISOString().slice(0, 7);
    } else {
      // ISO week bucket starting Monday
      const copy = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
      const day = copy.getUTCDay() || 7;
      copy.setUTCDate(copy.getUTCDate() - day + 1);
      key = `Mgg ${copy.toISOString().slice(5, 10)}`;
    }

    const existing = map.get(key) || {
      label: key,
      orders: 0,
      revenue: 0,
      completedOrders: 0,
    };
    existing.orders += 1;
    existing.revenue += order.totalAmount;
    if (order.orderStatus === 'completed') {
      existing.completedOrders += 1;
    }
    map.set(key, existing);
  }

  const buckets = Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const completedOrders = validOrders.filter((o) => o.orderStatus === 'completed').length;

  return {
    period,
    totalRevenue,
    totalOrders: validOrders.length,
    completedOrders,
    buckets,
  };
}

export function generateCartKey(
  menuId: string,
  size: SizeOption,
  sugarLevel: string,
  iceLevel: string,
  notes: string
): string {
  return `${menuId}::${size}::${sugarLevel}::${iceLevel}::${notes.trim().toLowerCase()}`;
}

export function formatReceiptText(
  order: Order,
  cafe: { cafeName: string; address: string; city: string; phone: string },
  paperWidth: '58mm' | '80mm' = '80mm'
): string {
  const width = paperWidth === '58mm' ? 32 : 42;
  const line = '-'.repeat(width);
  const dbl = '='.repeat(width);

  const center = (text: string): string => {
    const trimmed = text.slice(0, width);
    const pad = Math.max(0, Math.floor((width - trimmed.length) / 2));
    return ' '.repeat(pad) + trimmed;
  };

  const pair = (left: string, right: string): string => {
    const space = Math.max(1, width - left.length - right.length);
    return left + ' '.repeat(space) + right;
  };

  const dt = new Date(order.createdAt);
  const dateStr = Number.isNaN(dt.getTime())
    ? order.createdAt
    : dt.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const lines: string[] = [
    center(cafe.cafeName.toUpperCase()),
    center(cafe.address),
    center(cafe.city),
    center(`Tel: ${cafe.phone}`),
    dbl,
    pair('No. Pesanan', order.orderNumber),
    pair('Tanggal', dateStr),
    pair('Pelanggan', order.customerName),
    pair('Layanan', ORDER_TYPE_LABELS[order.orderType].split(' (')[0]),
  ];

  if (order.orderType === 'dine_in' && order.tableNumber) {
    lines.push(pair('Meja', order.tableNumber));
  }
  if (order.orderType === 'delivery' && order.deliveryAddress) {
    lines.push(`Alamat: ${order.deliveryAddress}`);
  }

  lines.push(line);

  for (const item of order.items) {
    lines.push(item.name);
    const qtyLabel = `${item.quantity} x ${formatRupiah(item.unitPrice)}`;
    lines.push(pair(`  ${qtyLabel}`, formatRupiah(item.lineTotal)));
    const specParts: string[] = [item.size];
    if (item.category === 'Coffee' || item.category === 'Non Coffee' || item.category === 'Tea' || item.category === 'Minuman Dingin' || item.category === 'Menu Spesial') {
      specParts.push(item.sugarLevel, item.iceLevel);
    }
    lines.push(`  ${specParts.join(' · ')}`);
    if (item.notes) {
      lines.push(`  Catatan: ${item.notes}`);
    }
  }

  lines.push(line);
  lines.push(pair('Subtotal', formatRupiah(order.subtotal)));
  if (order.discountAmount > 0) {
    lines.push(
      pair(
        order.promoCode ? `Diskon (${order.promoCode})` : 'Diskon',
        `-${formatRupiah(order.discountAmount)}`
      )
    );
  }
  if (order.deliveryFee > 0) {
    lines.push(pair('Ongkos Kirim', formatRupiah(order.deliveryFee)));
  }
  lines.push(dbl);
  lines.push(pair('TOTAL', formatRupiah(order.totalAmount)));
  lines.push(line);
  lines.push(pair('Pembayaran', PAYMENT_METHOD_LABELS[order.paymentMethod]));
  lines.push(pair('Status', ORDER_STATUS_LABELS[order.orderStatus]));
  if (order.paymentReference) {
    lines.push(pair('Ref. Bayar', order.paymentReference));
  }
  if (order.notes) {
    lines.push(`Catatan: ${order.notes}`);
  }
  lines.push(dbl);
  lines.push(center('Terima kasih atas kunjungan Anda'));
  lines.push(center('Simpan struk ini untuk lacak pesanan'));

  return lines.join('\n');
}

