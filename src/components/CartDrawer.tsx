import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import type { CartItem, OrderType, PromoCode } from '../types/cafe';
import { calculateCartTotals, formatRupiah } from '../utils/pricing';
import { api } from '../lib/api';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  orderType: OrderType;
  appliedPromo: PromoCode | null;
  cartNotes: string;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onApplyPromo: (promo: PromoCode | null) => void;
  onChangeNotes: (notes: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  orderType,
  appliedPromo,
  cartNotes,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyPromo,
  onChangeNotes,
  onCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(appliedPromo?.code || '');
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  if (!isOpen) return null;

  const totals = calculateCartTotals(items, appliedPromo, orderType);

  const handleCheckPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoError('Masukkan kode promo terlebih dahulu.');
      setPromoMessage(null);
      return;
    }
    setCheckingPromo(true);
    setPromoError(null);
    setPromoMessage(null);
    try {
      const res = await api.validatePromo(code, totals.subtotal, orderType);
      onApplyPromo(res.promo);
      setPromoMessage(`Kode ${res.promo.code} berhasil diterapkan.`);
    } catch (err) {
      onApplyPromo(null);
      setPromoError(err instanceof Error ? err.message : 'Kode promo tidak valid.');
    } finally {
      setCheckingPromo(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#241E1A]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang belanja"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full max-w-md h-full flex flex-col border-l border-[#E5DCD0] shadow-2xl animate-soft-reveal">
        <div className="px-6 py-4 border-b border-[#E5DCD0] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#241E1A]">Keranjang Belanja</h2>
            <p className="text-xs text-[#695D53] tabular-nums">
              {items.reduce((s, i) => s + i.quantity, 0)} item dipilih
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang belanja"
            className="p-2 rounded-lg text-[#241E1A] hover:bg-[#EFE9DF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-[#A89B8C] stroke-[1.4] mb-3" aria-hidden="true" />
              <p className="font-display text-lg text-[#241E1A]">Keranjang masih kosong</p>
              <p className="mt-1 text-sm text-[#695D53] max-w-xs">
                Pilih kopi, teh, makanan berat, atau dessert favorit Anda untuk mulai memesan.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] transition-colors cursor-pointer"
              >
                Lihat Menu
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#E5DCD0]">
                {items.map((item) => (
                  <li key={item.cartKey} className="py-4 first:pt-0 flex gap-3.5">
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#EFE9DF] shrink-0">
                      <SafeImage src={item.imageUrl} alt={item.name} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-sans text-sm font-semibold text-[#241E1A] truncate">
                          {item.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          aria-label={`Hapus ${item.name} dari keranjang`}
                          className="p-1 text-[#8B7D70] hover:text-[#8B261D] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-xs text-[#695D53] mt-0.5">
                        {item.isDrink
                          ? `${item.size} · ${item.sugarLevel} · ${item.iceLevel}`
                          : item.category}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-[#695D53] italic mt-0.5">Catatan: {item.notes}</p>
                      )}
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#4A2E1B] tabular-nums">
                          {formatRupiah(item.unitPrice * item.quantity)}
                        </span>
                        <div className="flex items-center gap-1 border border-[#E5DCD0] bg-white rounded-md px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            aria-label={`Kurangi jumlah ${item.name}`}
                            className="p-1.5 text-[#241E1A] hover:bg-[#EFE9DF] rounded cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            aria-label={`Tambah jumlah ${item.name}`}
                            className="p-1.5 text-[#241E1A] hover:bg-[#EFE9DF] rounded cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Promo code */}
              <form onSubmit={handleCheckPromo} className="pt-4 border-t border-[#E5DCD0] space-y-2">
                <label htmlFor="cart-promo-input" className="text-xs font-semibold text-[#241E1A] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kode Promo</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: KALA10"
                    className="flex-1 px-3 py-2 text-sm bg-white border border-[#E5DCD0] rounded-lg uppercase placeholder:normal-case focus:border-[#4A2E1B]"
                  />
                  <button
                    type="submit"
                    disabled={checkingPromo}
                    className="px-4 py-2 text-sm font-medium bg-[#EFE9DF] text-[#241E1A] rounded-lg hover:bg-[#E5DCD0] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkingPromo ? 'Cek...' : 'Pakai'}
                  </button>
                </div>
                {promoMessage && <p className="text-xs text-[#1E5631]">{promoMessage}</p>}
                {(promoError || totals.promoError) && (
                  <p className="text-xs text-[#8B261D]">{promoError || totals.promoError}</p>
                )}
                {appliedPromo && !totals.promoError && (
                  <div className="flex items-center justify-between text-xs text-[#1E5631]">
                    <span>Promo aktif: {appliedPromo.code}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPromo(null);
                        setPromoInput('');
                        setPromoMessage(null);
                      }}
                      className="underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                )}
                <p className="text-xs text-[#695D53]">
                  Coba kode: KALA10, HEMAT20, atau GRATISONGKIR.
                </p>
              </form>

              {/* Order note */}
              <div className="pt-4 border-t border-[#E5DCD0] space-y-2">
                <label htmlFor="cart-order-notes" className="text-xs font-semibold text-[#241E1A] block">
                  Catatan Pesanan
                </label>
                <textarea
                  id="cart-order-notes"
                  value={cartNotes}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  rows={2}
                  maxLength={300}
                  placeholder="Permintaan khusus untuk pesanan ini..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-4 bg-white border-t border-[#E5DCD0] space-y-3">
            <div className="space-y-1.5 text-sm">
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
                <span>Total Pembayaran</span>
                <span className="tabular-nums">{formatRupiah(totals.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3 px-4 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] transition-colors cursor-pointer"
            >
              Lanjut ke Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
