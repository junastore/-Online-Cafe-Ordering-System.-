import { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type PublicConfig,
} from '../types/cafe';
import { formatReceiptText, formatRupiah } from '../utils/pricing';

interface ReceiptModalProps {
  order: Order;
  config: PublicConfig | null;
  onClose: () => void;
}

export function ReceiptModal({ order, config, onClose }: ReceiptModalProps) {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('80mm');

  const cafeInfo = {
    cafeName: config?.cafeName || 'Kala & Kopi',
    address: config?.address || 'Jl. Kemang Utara No. 28, Mampang Prapatan',
    city: config?.city || 'Jakarta Selatan 12730',
    phone: config?.phone || '+62 21 719 4480',
  };

  const dt = new Date(order.createdAt);
  const formattedDate = Number.isNaN(dt.getTime())
    ? order.createdAt
    : dt.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTxt = () => {
    const content = formatReceiptText(order, cafeInfo, paperWidth);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `struk-${order.orderNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isDrinkCategory = (cat: string) =>
    cat === 'Coffee' ||
    cat === 'Non Coffee' ||
    cat === 'Tea' ||
    cat === 'Minuman Dingin' ||
    cat === 'Menu Spesial';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241E1A]/55 backdrop-blur-[2px] p-4 print:bg-transparent print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full max-w-md max-h-[92vh] rounded-2xl border border-[#E5DCD0] shadow-2xl flex flex-col overflow-hidden animate-soft-reveal print:border-none print:shadow-none print:bg-transparent">
        {/* Modal Header (hidden on print) */}
        <div className="px-5 py-4 border-b border-[#E5DCD0] flex items-center justify-between gap-3 print:hidden">
          <div>
            <h2 id="receipt-modal-title" className="font-display text-lg font-semibold text-[#241E1A]">
              Struk Transaksi
            </h2>
            <p className="text-xs text-[#695D53] font-mono">{order.orderNumber}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau struk"
            className="p-2 rounded-lg text-[#241E1A] hover:bg-[#EFE9DF] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Paper size switcher */}
        <div className="px-5 py-3 bg-[#F2ECE3]/60 border-b border-[#E5DCD0] flex items-center justify-between gap-3 text-xs print:hidden">
          <span className="text-[#695D53] font-medium">Ukuran kertas thermal</span>
          <div className="flex items-center gap-1 p-0.5 bg-[#E5DCD0]/70 rounded-lg">
            {(['58mm', '80mm'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaperWidth(w)}
                className={`px-3 py-1 font-mono font-medium rounded-md transition-colors cursor-pointer ${
                  paperWidth === w ? 'bg-white text-[#241E1A] shadow-sm' : 'text-[#695D53]'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        {/* Printable Thermal Receipt Surface */}
        <div className="flex-1 overflow-y-auto p-5 flex items-start justify-center bg-[#EFE9DF]/60 print:p-0 print:bg-white print:overflow-visible">
          <div
            id="printable-receipt"
            data-paper={paperWidth}
            className={`bg-white text-[#1A1613] font-mono border border-[#DCD2C6] rounded-sm shadow-sm p-5 h-fit leading-snug tabular-nums ${
              paperWidth === '58mm' ? 'w-[250px] text-[11px]' : 'w-[340px] text-[12px]'
            }`}
          >
            <div className="text-center pb-3 border-b-2 border-dashed border-[#8E8174]">
              <p className="font-display text-lg font-bold tracking-tight text-[#1A1613]">
                {cafeInfo.cafeName}
              </p>
              <p className="mt-1 text-[10px] text-[#4E443B]">{cafeInfo.address}</p>
              <p className="text-[10px] text-[#4E443B]">{cafeInfo.city}</p>
              <p className="text-[10px] text-[#4E443B]">Tel: {cafeInfo.phone}</p>
            </div>

            <div className="py-3 space-y-1 border-b border-dashed border-[#8E8174] text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">No. Pesanan</span>
                <span className="font-semibold text-right">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Tanggal</span>
                <span className="text-right">{formattedDate}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Pelanggan</span>
                <span className="text-right truncate max-w-[160px]">{order.customerName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Layanan</span>
                <span className="text-right">
                  {ORDER_TYPE_LABELS[order.orderType].split(' (')[0]}
                  {order.orderType === 'dine_in' && order.tableNumber
                    ? ` · Meja ${order.tableNumber}`
                    : ''}
                </span>
              </div>
              {order.orderType === 'delivery' && order.deliveryAddress && (
                <p className="pt-1 text-[10px] text-[#4E443B]">
                  Alamat: {order.deliveryAddress}
                </p>
              )}
            </div>

            <ul className="py-3 space-y-2.5 border-b border-dashed border-[#8E8174]">
              {order.items.map((item, idx) => (
                <li key={idx}>
                  <p className="font-semibold text-[#1A1613]">{item.name}</p>
                  <div className="flex justify-between gap-2 text-[11px]">
                    <span className="text-[#4E443B]">
                      {item.quantity} x {formatRupiah(item.unitPrice)}
                    </span>
                    <span>{formatRupiah(item.lineTotal)}</span>
                  </div>
                  <p className="text-[10px] text-[#695D53]">
                    {item.size}
                    {isDrinkCategory(item.category) ? ` · ${item.sugarLevel} · ${item.iceLevel}` : ''}
                  </p>
                  {item.notes && (
                    <p className="text-[10px] text-[#695D53] italic">Catatan: {item.notes}</p>
                  )}
                </li>
              ))}
            </ul>

            <div className="py-3 space-y-1 border-b border-dashed border-[#8E8174] text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Subtotal</span>
                <span>{formatRupiah(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#4E443B]">
                    Diskon{order.promoCode ? ` (${order.promoCode})` : ''}
                  </span>
                  <span>-{formatRupiah(order.discountAmount)}</span>
                </div>
              )}
              {order.deliveryFee > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#4E443B]">Ongkos Kirim</span>
                  <span>{formatRupiah(order.deliveryFee)}</span>
                </div>
              )}
              <div className="pt-2 mt-1 border-t border-solid border-[#1A1613] flex justify-between gap-2 text-[13px] font-bold">
                <span>TOTAL</span>
                <span>{formatRupiah(order.totalAmount)}</span>
              </div>
            </div>

            <div className="py-3 space-y-1 border-b border-dashed border-[#8E8174] text-[10px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Pembayaran</span>
                <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Status Bayar</span>
                <span>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4E443B]">Status Order</span>
                <span>{ORDER_STATUS_LABELS[order.orderStatus]}</span>
              </div>
              {order.paymentReference && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#4E443B]">Ref. Bayar</span>
                  <span>{order.paymentReference}</span>
                </div>
              )}
              {order.notes && (
                <p className="pt-1 text-[#4E443B]">Catatan: {order.notes}</p>
              )}
            </div>

            <div className="pt-3 text-center text-[10px] text-[#4E443B] space-y-0.5">
              <p className="font-semibold text-[#1A1613]">Terima kasih atas kunjungan Anda</p>
              <p>Simpan struk ini untuk lacak pesanan</p>
              {config?.instagram && <p>{config.instagram}</p>}
            </div>
          </div>
        </div>

        {/* Actions (hidden on print) */}
        <div className="px-5 py-4 bg-white border-t border-[#E5DCD0] flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Cetak Struk</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh (.txt)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
