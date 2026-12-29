import { useState } from 'react';
import { Check, CheckCircle2, Copy, MessageCircle, Search } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type PublicConfig,
} from '../types/cafe';
import { buildWhatsAppOrderUrl, formatRupiah } from '../utils/pricing';
import { api } from '../lib/api';

interface PaymentConfirmationViewProps {
  order: Order;
  config: PublicConfig | null;
  onOrderUpdated: (order: Order) => void;
  onTrackOrder: (orderNumber: string) => void;
  onBackToMenu: () => void;
}

function QrisGraphic({ seed }: { seed: string }) {
  // Deterministic minimal QR-inspired visual block for Kala & Kopi merchant display
  const size = 15;
  const cells: Array<{ x: number; y: number }> = [];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const isFinder = (r: number, c: number) =>
    (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        const edge =
          r === 0 ||
          r === 4 ||
          c === 0 ||
          c === 4 ||
          r === size - 1 ||
          r === size - 5 ||
          c === size - 1 ||
          c === size - 5;
        const inner =
          (r === 2 && c === 2) ||
          (r === 2 && c === size - 3) ||
          (r === size - 3 && c === 2);
        if (edge || inner) cells.push({ x: c, y: r });
      } else {
        h ^= (r * 31 + c * 17);
        h = Math.imul(h, 16777619);
        if ((Math.abs(h) % 10) < 5) {
          cells.push({ x: c, y: r });
        }
      }
    }
  }

  return (
    <div className="inline-block p-4 bg-white border border-[#E5DCD0] rounded-xl">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-44 h-44 text-[#241E1A]"
        role="img"
        aria-label={`Kode QRIS pembayaran untuk pesanan ${seed}`}
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {cells.map((cell, i) => (
          <rect key={i} x={cell.x} y={cell.y} width={1} height={1} fill="currentColor" />
        ))}
      </svg>
      <p className="mt-2 text-center text-xs font-medium text-[#241E1A]">QRIS · Kala &amp; Kopi</p>
      <p className="text-center text-[11px] text-[#695D53]">NMID: ID1020261229001</p>
    </div>
  );
}

export function PaymentConfirmationView({
  order,
  config,
  onOrderUpdated,
  onTrackOrder,
  onBackToMenu,
}: PaymentConfirmationViewProps) {
  const [reference, setReference] = useState(order.paymentReference || '');
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const waUrl = buildWhatsAppOrderUrl(order, config?.whatsapp || '6281288990011');

  const copyValue = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedText(val);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirming(true);
    setFeedback(null);
    try {
      const res = await api.confirmPayment(order.orderNumber, reference);
      onOrderUpdated(res.order);
      setFeedback('Konfirmasi pembayaran diterima. Kasir kami akan segera memverifikasi.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengirim konfirmasi.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-soft-reveal">
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E5DCD0] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5DCD0]">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#1E5631] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
                Pesanan Berhasil Dibuat
              </h1>
              <p className="mt-1 text-sm text-[#695D53]">
                Simpan nomor pesanan Anda untuk memantau status secara real-time.
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-[#695D53]">Nomor Pesanan</p>
            <div className="mt-0.5 flex sm:justify-end items-center gap-2">
              <span className="font-mono text-lg font-medium text-[#4A2E1B] tabular-nums">
                {order.orderNumber}
              </span>
              <button
                type="button"
                onClick={() => copyValue(order.orderNumber)}
                aria-label="Salin nomor pesanan"
                className="p-1.5 rounded hover:bg-[#F2ECE3] text-[#695D53] cursor-pointer"
              >
                {copiedText === order.orderNumber ? (
                  <Check className="w-4 h-4 text-[#1E5631]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Status Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-[#695D53]">Status Pesanan</p>
            <p className="mt-0.5 font-semibold text-[#241E1A]">{ORDER_STATUS_LABELS[order.orderStatus]}</p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Status Pembayaran</p>
            <p className="mt-0.5 font-semibold text-[#8C5319]">
              {PAYMENT_STATUS_LABELS[order.paymentStatus]}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Metode</p>
            <p className="mt-0.5 font-medium text-[#241E1A]">
              {PAYMENT_METHOD_LABELS[order.paymentMethod]}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Total Pembayaran</p>
            <p className="mt-0.5 font-semibold text-[#4A2E1B] tabular-nums">
              {formatRupiah(order.totalAmount)}
            </p>
          </div>
        </div>

        {/* Payment Instructions */}
        <div className="p-5 sm:p-6 rounded-xl bg-[#FAF7F2] border border-[#E5DCD0] space-y-4">
          <h2 className="font-sans text-base font-semibold text-[#241E1A]">
            Instruksi Pembayaran · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </h2>

          {order.paymentMethod === 'qris' && (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <QrisGraphic seed={order.orderNumber} />
              <div className="text-sm text-[#695D53] space-y-2">
                <p className="font-medium text-[#241E1A]">Langkah pembayaran QRIS:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Buka aplikasi m-banking atau e-wallet pilihan Anda.</li>
                  <li>Pindai kode QR di samping.</li>
                  <li>Pastikan nominal tepat <strong className="text-[#241E1A] tabular-nums">{formatRupiah(order.totalAmount)}</strong>.</li>
                  <li>Setelah berhasil, klik tombol konfirmasi di bawah.</li>
                </ol>
              </div>
            </div>
          )}

          {order.paymentMethod === 'bank_transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(config?.bankAccounts || []).map((acc) => (
                <div key={acc.bank} className="p-4 bg-white rounded-lg border border-[#E5DCD0]">
                  <p className="text-xs font-medium text-[#695D53]">{acc.bank}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-medium text-[#241E1A] tabular-nums">
                      {acc.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue(acc.accountNumber.replace(/\s+/g, ''))}
                      className="text-xs font-medium text-[#4A2E1B] underline cursor-pointer"
                    >
                      {copiedText === acc.accountNumber.replace(/\s+/g, '') ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[#695D53]">a.n. {acc.accountName}</p>
                </div>
              ))}
            </div>
          )}

          {order.paymentMethod === 'ewallet' && (
            <div className="space-y-3">
              {(config?.ewallets || []).map((ew) => (
                <div key={ew.provider} className="p-4 bg-white rounded-lg border border-[#E5DCD0]">
                  <p className="text-xs font-medium text-[#695D53]">{ew.provider}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-lg font-medium text-[#241E1A] tabular-nums">
                      {ew.number}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue(ew.number.replace(/\D/g, ''))}
                      className="text-xs font-medium text-[#4A2E1B] underline cursor-pointer"
                    >
                      {copiedText === ew.number.replace(/\D/g, '') ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[#695D53]">a.n. {ew.accountName}</p>
                </div>
              ))}
            </div>
          )}

          {order.paymentMethod === 'cod' && (
            <p className="text-sm text-[#695D53] leading-relaxed">
              Silakan lakukan pembayaran tunai sebesar{' '}
              <strong className="text-[#241E1A] tabular-nums">{formatRupiah(order.totalAmount)}</strong>{' '}
              {order.orderType === 'delivery'
                ? 'kepada kurir saat pesanan tiba di alamat Anda.'
                : 'di kasir Kala & Kopi saat mengambil pesanan.'}
            </p>
          )}

          {order.paymentMethod !== 'cod' && order.paymentStatus !== 'paid' && (
            <form onSubmit={handleConfirm} className="pt-4 border-t border-[#E5DCD0] space-y-3">
              <label htmlFor="payment-ref-input" className="block text-xs font-semibold text-[#241E1A]">
                Konfirmasi Pembayaran (opsional: nomor referensi / nama pengirim)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="payment-ref-input"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Contoh: Transfer a.n. Budi / Ref 123456"
                  className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
                <button
                  type="submit"
                  disabled={confirming}
                  className="px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {confirming ? 'Mengirim...' : 'Saya Sudah Membayar'}
                </button>
              </div>
              {feedback && <p className="text-xs text-[#1E5631]">{feedback}</p>}
            </form>
          )}
        </div>

        {/* Receipt details */}
        <div className="space-y-2 text-sm">
          <p className="text-xs font-semibold text-[#241E1A]">
            Detail Transaksi · {ORDER_TYPE_LABELS[order.orderType]}
            {order.tableNumber ? ` · Meja ${order.tableNumber}` : ''}
          </p>
          <p className="text-xs text-[#695D53]">
            Atas nama {order.customerName}
            {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ''}
          </p>
          <ul className="pt-2 divide-y divide-[#F2ECE3]">
            {order.items.map((item, idx) => (
              <li key={idx} className="py-2 flex justify-between gap-4">
                <span className="text-[#241E1A]">
                  {item.quantity}x {item.name} ({item.size})
                </span>
                <span className="tabular-nums text-[#241E1A]">{formatRupiah(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="pt-3 border-t border-[#E5DCD0] flex justify-between font-semibold text-[#241E1A]">
            <span>Total</span>
            <span className="tabular-nums">{formatRupiah(order.totalAmount)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-[#E5DCD0] flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onTrackOrder(order.orderNumber)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>Lacak Pesanan</span>
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1E5631] text-white rounded-lg hover:bg-[#174325] transition-colors"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Kirim ke WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={onBackToMenu}
            className="px-5 py-2.5 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] cursor-pointer"
          >
            Pesan Lagi
          </button>
        </div>
      </div>
    </section>
  );
}
