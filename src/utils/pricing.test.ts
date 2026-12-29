import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateSalesReport,
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  calculateUnitPrice,
  formatReceiptText,
  formatRupiah,
  getNextOrderStatus,
  sanitizeImageUrl,
  validateCheckoutInput,
} from './pricing';
import type { Order, PromoCode } from '../types/cafe';

test('formatRupiah formats Indonesian currency accurately', () => {
  assert.equal(formatRupiah(32000), 'Rp32.000');
  assert.equal(formatRupiah(0), 'Rp0');
});

test('calculateUnitPrice applies size deltas only when allowSize is true', () => {
  assert.equal(calculateUnitPrice(28000, 'Small', true), 28000);
  assert.equal(calculateUnitPrice(28000, 'Medium', true), 32000);
  assert.equal(calculateUnitPrice(28000, 'Large', true), 36000);
  assert.equal(calculateUnitPrice(48000, 'Large', false), 48000);
});

test('calculateCartTotals computes percent promo with max cap and delivery fee', () => {
  const promo: PromoCode = {
    id: 'p1',
    code: 'KALA10',
    title: 'Diskon 10%',
    description: 'Diskon 10% maks Rp20.000',
    discountType: 'percent',
    discountValue: 10,
    minSubtotal: 50000,
    maxDiscount: 20000,
    active: true,
    expiresAt: '2029-12-31T23:59:59.000Z',
    usageCount: 0,
  };

  const totals = calculateCartTotals(
    [{ unitPrice: 30000, quantity: 2 }],
    promo,
    'delivery',
    Date.parse('2026-12-29T12:00:00.000Z')
  );
  assert.equal(totals.subtotal, 60000);
  assert.equal(totals.discountAmount, 6000);
  assert.equal(totals.deliveryFee, 12000);
  assert.equal(totals.totalAmount, 66000);
  assert.equal(totals.appliedPromoCode, 'KALA10');
  assert.equal(totals.promoError, null);
});

test('calculateCartTotals rejects expired or below-minimum promo', () => {
  const promo: PromoCode = {
    id: 'p2',
    code: 'MIN100',
    title: 'Min 100k',
    description: 'Min 100k',
    discountType: 'fixed',
    discountValue: 15000,
    minSubtotal: 100000,
    maxDiscount: 15000,
    active: true,
    expiresAt: '2029-12-31T23:59:59.000Z',
    usageCount: 0,
  };
  const res = calculateCartTotals(
    [{ unitPrice: 30000, quantity: 1 }],
    promo,
    'take_away',
    Date.parse('2026-12-29T12:00:00.000Z')
  );
  assert.equal(res.discountAmount, 0);
  assert.equal(res.appliedPromoCode, null);
  assert.ok(res.promoError);
});

test('validateCheckoutInput checks dine in table and delivery address', () => {
  const invalidDineIn = validateCheckoutInput({
    customerName: 'Budi',
    whatsapp: '081234567890',
    orderType: 'dine_in',
    tableNumber: '',
    deliveryAddress: '',
    paymentMethod: 'qris',
  });
  assert.equal(invalidDineIn.valid, false);
  assert.ok(invalidDineIn.errors.tableNumber);

  const validDelivery = validateCheckoutInput({
    customerName: 'Siti Rahma',
    whatsapp: '081234567890',
    orderType: 'delivery',
    tableNumber: '',
    deliveryAddress: 'Jl. Kemang Raya No. 12, Jakarta Selatan',
    paymentMethod: 'ewallet',
  });
  assert.equal(validDelivery.valid, true);
});

test('getNextOrderStatus follows order type specific flow', () => {
  assert.equal(getNextOrderStatus('preparing', 'dine_in'), 'ready_for_pickup');
  assert.equal(getNextOrderStatus('preparing', 'delivery'), 'out_for_delivery');
  assert.equal(getNextOrderStatus('completed', 'delivery'), null);
});

test('sanitizeImageUrl rejects javascript protocol and accepts relative or https URLs', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('/src/assets/images/test.jpg'), '/src/assets/images/test.jpg');
  assert.equal(sanitizeImageUrl('https://example.com/photo.jpg'), 'https://example.com/photo.jpg');
});

test('buildWhatsAppOrderUrl encodes message safely and normalizes phone', () => {
  const order: Order = {
    id: 'o1',
    orderNumber: 'KK-20261229-001',
    userId: null,
    customerName: 'Raka',
    whatsapp: '081234567890',
    orderType: 'take_away',
    tableNumber: '',
    deliveryAddress: '',
    notes: 'Tanpa sedotan',
    items: [
      {
        menuId: 'm1',
        name: 'Es Kopi Susu Kala',
        category: 'Coffee',
        imageUrl: '',
        unitPrice: 28000,
        quantity: 2,
        lineTotal: 56000,
        size: 'Small',
        sugarLevel: 'Normal (100%)',
        iceLevel: 'Normal Ice',
        notes: '',
      },
    ],
    subtotal: 56000,
    discountAmount: 0,
    deliveryFee: 0,
    totalAmount: 56000,
    promoCode: null,
    paymentMethod: 'qris',
    paymentStatus: 'unpaid',
    paymentReference: '',
    orderStatus: 'waiting_confirmation',
    timeline: [],
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:00:00.000Z',
  };
  const url = buildWhatsAppOrderUrl(order, '081288990011');
  assert.ok(url.startsWith('https://wa.me/6281288990011?text='));
  assert.ok(url.includes('KK-20261229-001'));
});

test('aggregateSalesReport sums daily revenue and ignores failed payments', () => {
  const baseOrder: Order = {
    id: 'o1',
    orderNumber: 'KK-1',
    userId: null,
    customerName: 'A',
    whatsapp: '081234567890',
    orderType: 'take_away',
    tableNumber: '',
    deliveryAddress: '',
    notes: '',
    items: [],
    subtotal: 50000,
    discountAmount: 0,
    deliveryFee: 0,
    totalAmount: 50000,
    promoCode: null,
    paymentMethod: 'qris',
    paymentStatus: 'paid',
    paymentReference: '',
    orderStatus: 'completed',
    timeline: [],
    createdAt: '2026-12-29T08:00:00.000Z',
    updatedAt: '2026-12-29T08:00:00.000Z',
  };
  const report = aggregateSalesReport(
    [
      baseOrder,
      { ...baseOrder, id: 'o2', totalAmount: 30000 },
      { ...baseOrder, id: 'o3', totalAmount: 99000, paymentStatus: 'failed' },
    ],
    'daily'
  );
  assert.equal(report.totalOrders, 2);
  assert.equal(report.totalRevenue, 80000);
  assert.equal(report.buckets.length, 1);
  assert.equal(report.buckets[0].label, '2026-12-29');
});

test('formatReceiptText renders complete thermal receipt details for 58mm and 80mm', () => {
  const order: Order = {
    id: 'o-rcpt',
    orderNumber: 'KK-20261229-99',
    userId: null,
    customerName: 'Siti Aminah',
    whatsapp: '6281234567890',
    orderType: 'dine_in',
    tableNumber: '04',
    deliveryAddress: '',
    notes: 'Tanpa sedotan plastik',
    items: [
      {
        menuId: 'm1',
        name: 'Es Kopi Susu Kala',
        category: 'Coffee',
        imageUrl: '',
        unitPrice: 32000,
        quantity: 2,
        lineTotal: 64000,
        size: 'Medium',
        sugarLevel: 'Less Sugar (70%)',
        iceLevel: 'Less Ice',
        notes: 'Pisah es',
      },
    ],
    subtotal: 64000,
    discountAmount: 6400,
    deliveryFee: 0,
    totalAmount: 57600,
    promoCode: 'KALA10',
    paymentMethod: 'qris',
    paymentStatus: 'paid',
    paymentReference: 'QRIS-001',
    orderStatus: 'preparing',
    timeline: [],
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:00:00.000Z',
  };
  const cafe = {
    cafeName: 'Kala & Kopi',
    address: 'Jl. Kemang Utara No. 28',
    city: 'Jakarta Selatan',
    phone: '+62 21 719 4480',
  };
  const txt80 = formatReceiptText(order, cafe, '80mm');
  assert.ok(txt80.includes('KALA & KOPI'));
  assert.ok(txt80.includes('KK-20261229-99'));
  assert.ok(txt80.includes('Siti Aminah'));
  assert.ok(txt80.includes('Meja'));
  assert.ok(txt80.includes('04'));
  assert.ok(txt80.includes('Diskon (KALA10)'));
  assert.ok(txt80.includes('Rp57.600'));
  assert.ok(txt80.includes('Pisah es'));

  const txt58 = formatReceiptText(order, cafe, '58mm');
  assert.ok(txt58.includes('--------------------------------'));
  assert.ok(txt58.includes('TOTAL'));
});
