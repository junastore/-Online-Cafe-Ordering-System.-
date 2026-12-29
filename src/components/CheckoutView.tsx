import { useState } from 'react';
import { ArrowLeft, Banknote, QrCode, Smartphone, Wallet } from 'lucide-react';
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type CartItem,
  type Order,
  type OrderType,
  type PaymentMethod,
  type PromoCode,
  type UserProfile,
} from '../types/cafe';
import { calculateCartTotals, formatRupiah, validateCheckoutInput } from '../utils/pricing';
import { api } from '../lib/api';

interface CheckoutViewProps {
  items: CartItem[];
  orderType: OrderType;
  appliedPromo: PromoCode | null;
  cartNotes: string;
  user: UserProfile | null;
  onChangeOrderType: (t: OrderType) => void;
  onBackToMenu: () => void;
  onOrderCreated: (order: Order) => void;
}

const PAYMENT_OPTIONS: Array<{
  method: PaymentMethod;
  desc: string;
  icon: typeof QrCode;
}> = [
  { method: 'qris', desc: 'Scan QRIS instan dari m-banking atau e-wallet.', icon: QrCode },
  { method: 'bank_transfer', desc: 'BCA & Bank Mandiri a.n. PT Kala Ruang Kopi.', icon: Banknote },
  { method: 'ewallet', desc: 'GoPay, OVO, Dana, atau ShopeePay.', icon: Smartphone },
  { method: 'cod', desc: 'Bayar tunai di kasir atau saat pesanan tiba.', icon: Wallet },
];

export function CheckoutView({
  items,
  orderType,
  appliedPromo,
  cartNotes,
  user,
  onChangeOrderType,
  onBackToMenu,
  onOrderCreated,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [whatsapp, setWhatsapp] = useState(user?.phone || '');
  const [tableNumber, setTableNumber] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [notes, setNotes] = useState(cartNotes);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totals = calculateCartTotals(items, appliedPromo, orderType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const check = validateCheckoutInput({
      customerName,
      whatsapp,
      orderType,
      tableNumber,
      deliveryAddress,
      paymentMethod,
      notes,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await api.createOrder({
        customerName: customerName.trim(),
        whatsapp: whatsapp.trim(),
        orderType,
        tableNumber: tableNumber.trim(),
        deliveryAddress: deliveryAddress.trim(),
        notes: notes.trim(),
        paymentMethod,
        promoCode: totals.appliedPromoCode,
        items: items.map((item) => ({
          menuId: item.menuId,
          quantity: item.quantity,
          size: item.size,
          sugarLevel: item.sugarLevel,
          iceLevel: item.iceLevel,
          notes: item.notes,
        })),
      });
      onOrderCreated(res.order);
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string> };
      if (apiErr.errors) setErrors(apiErr.errors);
      setSubmitError(apiErr.message || 'Gagal mengirim pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#241E1A]">Keranjang kosong</h1>
        <p className="mt-2 text-sm text-[#695D53]">Silakan tambahkan menu sebelum melanjutkan checkout.</p>
        <button
          type="button"
          onClick={onBackToMenu}
          className="mt-6 px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg cursor-pointer"
        >
          Kembali ke Menu
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-soft-reveal">
      <button
        type="button"
        onClick={onBackToMenu}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#695D53] hover:text-[#241E1A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Menu</span>
      </button>

      <h1 className="font-display text-3xl font-semibold text-[#241E1A] mb-8">
        Checkout &amp; Pemesanan
      </h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" noValidate>
        <div className="lg:col-span-7 space-y-6">
          {submitError && (
            <div className="p-4 rounded-xl bg-[#FDF2F0] border border-[#E6C5BF] text-sm text-[#8B261D]">
              {submitError}
            </div>
          )}

          {/* Layanan */}
          <div className="p-6 rounded-2xl bg-white border border-[#E5DCD0] space-y-4">
            <h2 className="font-sans text-base font-semibold text-[#241E1A]">1. Jenis Layanan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['dine_in', 'take_away', 'delivery'] as OrderType[]).map((type) => {
                const active = orderType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onChangeOrderType(type)}
                    className={`py-3 px-3.5 text-sm font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#4A2E1B] text-[#FAF7F2] border-[#4A2E1B]'
                        : 'bg-[#FAF7F2] text-[#241E1A] border-[#E5DCD0] hover:border-[#4A2E1B]'
                    }`}
                  >
                    {ORDER_TYPE_LABELS[type]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Data Pelanggan */}
          <div className="p-6 rounded-2xl bg-white border border-[#E5DCD0] space-y-4">
            <h2 className="font-sans text-base font-semibold text-[#241E1A]">2. Informasi Pelanggan</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="checkout-name" className="block text-xs font-medium text-[#241E1A] mb-1.5">
                  Nama Lengkap *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
                {errors.customerName && (
                  <p className="mt-1 text-xs text-[#8B261D]">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-whatsapp" className="block text-xs font-medium text-[#241E1A] mb-1.5">
                  Nomor WhatsApp *
                </label>
                <input
                  id="checkout-whatsapp"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="081234567890"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
                {errors.whatsapp && (
                  <p className="mt-1 text-xs text-[#8B261D]">{errors.whatsapp}</p>
                )}
              </div>
            </div>

            {orderType === 'dine_in' && (
              <div>
                <label htmlFor="checkout-table" className="block text-xs font-medium text-[#241E1A] mb-1.5">
                  Nomor Meja *
                </label>
                <input
                  id="checkout-table"
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="Contoh: 05"
                  className="w-full sm:w-48 px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
                {errors.tableNumber && (
                  <p className="mt-1 text-xs text-[#8B261D]">{errors.tableNumber}</p>
                )}
              </div>
            )}

            {orderType === 'delivery' && (
              <div>
                <label htmlFor="checkout-address" className="block text-xs font-medium text-[#241E1A] mb-1.5">
                  Alamat Pengiriman Lengkap *
                </label>
                <textarea
                  id="checkout-address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  rows={3}
                  placeholder="Nama jalan, nomor rumah/gedung, patokan, dan kecamatan..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
                {errors.deliveryAddress && (
                  <p className="mt-1 text-xs text-[#8B261D]">{errors.deliveryAddress}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#241E1A] mb-1.5">
                Catatan Pesanan (opsional)
              </label>
              <textarea
                id="checkout-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Instruksi tambahan untuk barista atau kurir..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
              />
            </div>
          </div>

          {/* Metode Pembayaran */}
          <div className="p-6 rounded-2xl bg-white border border-[#E5DCD0] space-y-4">
            <h2 className="font-sans text-base font-semibold text-[#241E1A]">3. Metode Pembayaran</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.method;
                return (
                  <button
                    key={opt.method}
                    type="button"
                    onClick={() => setPaymentMethod(opt.method)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#4A2E1B] text-[#FAF7F2] border-[#4A2E1B]'
                        : 'bg-[#FAF7F2] text-[#241E1A] border-[#E5DCD0] hover:border-[#4A2E1B]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium text-sm">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{PAYMENT_METHOD_LABELS[opt.method]}</span>
                    </div>
                    <p className={`mt-1 text-xs ${active ? 'text-[#E5DCD0]' : 'text-[#695D53]'}`}>
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 p-6 rounded-2xl bg-white border border-[#E5DCD0] space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#241E1A]">Ringkasan Pesanan</h2>
          <ul className="divide-y divide-[#F2ECE3] max-h-80 overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.cartKey} className="py-3 first:pt-0 flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#241E1A]">
                    {item.quantity}x {item.name}
                  </p>
                  <p className="text-xs text-[#695D53]">
                    {item.isDrink ? `${item.size} · ${item.sugarLevel} · ${item.iceLevel}` : item.category}
                  </p>
                </div>
                <span className="font-medium text-[#241E1A] tabular-nums shrink-0">
                  {formatRupiah(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-[#E5DCD0] space-y-2 text-sm">
            <div className="flex justify-between text-[#695D53]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatRupiah(totals.subtotal)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-[#1E5631]">
                <span>Diskon ({totals.appliedPromoCode})</span>
                <span className="tabular-nums">-{formatRupiah(totals.discountAmount)}</span>
              </div>
            )}
            {orderType === 'delivery' && (
              <div className="flex justify-between text-[#695D53]">
                <span>Ongkos Kirim</span>
                <span className="tabular-nums">
                  {totals.deliveryFee === 0 ? 'Gratis' : formatRupiah(totals.deliveryFee)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[#E5DCD0] flex justify-between text-base font-semibold text-[#241E1A]">
              <span>Total Bayar</span>
              <span className="tabular-nums">{formatRupiah(totals.totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Memproses Pesanan...' : `Buat Pesanan · ${formatRupiah(totals.totalAmount)}`}
          </button>
        </aside>
      </form>
    </section>
  );
}
