import { useEffect, useState } from 'react';
import { Check, MessageCircle, RefreshCw, Search } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type PublicConfig,
} from '../types/cafe';
import { buildWhatsAppOrderUrl, formatRupiah, getRelevantStatusFlow } from '../utils/pricing';
import { api } from '../lib/api';

interface TrackingViewProps {
  initialOrderNumber?: string;
  config: PublicConfig | null;
}

export function TrackingView({ initialOrderNumber = '', config }: TrackingViewProps) {
  const [query, setQuery] = useState(initialOrderNumber);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = async (code: string, silent = false) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setError('Masukkan nomor pesanan terlebih dahulu.');
      return;
    }
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.trackOrder(clean);
      setOrder(res.order);
    } catch (err) {
      if (!silent) {
        setOrder(null);
        setError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      setQuery(initialOrderNumber);
      fetchOrder(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  // Poll every 10s while order is active
  useEffect(() => {
    if (!order || order.orderStatus === 'completed') return;
    const timer = setInterval(() => {
      fetchOrder(order.orderNumber, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [order?.orderNumber, order?.orderStatus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(query);
  };

  const flow = order ? getRelevantStatusFlow(order.orderType) : [];
  const currentIdx = order ? flow.indexOf(order.orderStatus) : -1;

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-soft-reveal">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#695D53]">Pelacakan Real-Time</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#241E1A]">
          Lacak Pesanan
        </h1>
        <p className="mt-2 text-sm text-[#695D53]">
          Masukkan nomor pesanan Anda untuk melihat perkembangan terbaru dari barista &amp; dapur kami.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#695D53] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            placeholder="Contoh: KK-DEMO-001"
            aria-label="Nomor pesanan"
            className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#E5DCD0] rounded-lg font-mono uppercase placeholder:normal-case placeholder:font-sans focus:border-[#4A2E1B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {loading ? 'Mencari...' : 'Lacak'}
        </button>
      </form>

      <div className="mb-8 flex flex-wrap items-center gap-2 text-xs text-[#695D53]">
        <span>Contoh nomor pesanan:</span>
        {['KK-DEMO-001', 'KK-DEMO-002'].map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => {
              setQuery(sample);
              fetchOrder(sample);
            }}
            className="font-mono underline hover:text-[#4A2E1B] cursor-pointer"
          >
            {sample}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDF2F0] border border-[#E6C5BF] text-sm text-[#8B261D]">
          {error}
        </div>
      )}

      {order && (
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E5DCD0] space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5DCD0]">
            <div>
              <p className="text-xs text-[#695D53]">Nomor Pesanan</p>
              <h2 className="font-mono text-2xl font-medium text-[#241E1A] tabular-nums">
                {order.orderNumber}
              </h2>
              <p className="mt-1 text-xs text-[#695D53]">
                {order.customerName} · {ORDER_TYPE_LABELS[order.orderType]}
                {order.tableNumber ? ` · Meja ${order.tableNumber}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fetchOrder(order.orderNumber)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Perbarui</span>
              </button>
              <a
                href={buildWhatsAppOrderUrl(order, config?.whatsapp || '6281288990011')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1E5631] text-white rounded-lg hover:bg-[#174325]"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* 6-step order timeline adapted per Dine In / Take Away / Delivery */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <h3 className="font-sans text-sm font-semibold text-[#241E1A]">
                Status Saat Ini: {ORDER_STATUS_LABELS[order.orderStatus]}
              </h3>
              <span className="text-xs text-[#695D53]">
                Pembayaran: {PAYMENT_STATUS_LABELS[order.paymentStatus]} ({PAYMENT_METHOD_LABELS[order.paymentMethod]})
              </span>
            </div>

            <ol className="space-y-4">
              {flow.map((step, idx) => {
                const done = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                const entry = order.timeline.find((t) => t.status === step);
                return (
                  <li key={step} className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-medium border ${
                        done
                          ? 'bg-[#4A2E1B] border-[#4A2E1B] text-[#FAF7F2]'
                          : 'bg-[#FAF7F2] border-[#D8CEC2] text-[#A89B8C]'
                      }`}
                    >
                      {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          isCurrent
                            ? 'text-[#4A2E1B] font-semibold'
                            : done
                            ? 'text-[#241E1A]'
                            : 'text-[#8B7D70]'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[step]}
                      </p>
                      {entry && (
                        <p className="text-xs text-[#695D53] mt-0.5">
                          {new Date(entry.at).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {entry.note}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Order items summary */}
          <div className="pt-6 border-t border-[#E5DCD0] space-y-3 text-sm">
            <h3 className="font-sans text-sm font-semibold text-[#241E1A]">Rincian Pesanan</h3>
            <ul className="divide-y divide-[#F2ECE3]">
              {order.items.map((item, idx) => (
                <li key={idx} className="py-2.5 flex justify-between gap-4">
                  <div>
                    <p className="text-[#241E1A] font-medium">
                      {item.quantity}x {item.name}
                    </p>
                    <p className="text-xs text-[#695D53]">
                      {item.size}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </p>
                  </div>
                  <span className="tabular-nums text-[#241E1A] shrink-0">
                    {formatRupiah(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[#E5DCD0] space-y-1">
              <div className="flex justify-between text-[#695D53]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatRupiah(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#1E5631]">
                  <span>Diskon ({order.promoCode})</span>
                  <span className="tabular-nums">-{formatRupiah(order.discountAmount)}</span>
                </div>
              )}
              {order.deliveryFee > 0 && (
                <div className="flex justify-between text-[#695D53]">
                  <span>Ongkos Kirim</span>
                  <span className="tabular-nums">{formatRupiah(order.deliveryFee)}</span>
                </div>
              )}
              <div className="pt-2 flex justify-between font-semibold text-[#241E1A] text-base">
                <span>Total Pembayaran</span>
                <span className="tabular-nums">{formatRupiah(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
