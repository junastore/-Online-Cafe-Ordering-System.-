import { useState } from 'react';
import { Heart, Minus, Plus, X } from 'lucide-react';
import {
  ICE_LEVELS,
  SIZE_OPTIONS,
  SUGAR_LEVELS,
  type IceLevel,
  type MenuItem,
  type SizeOption,
  type SugarLevel,
} from '../types/cafe';
import { calculateUnitPrice, formatRupiah, getSizeDelta } from '../utils/pricing';
import { SafeImage } from './SafeImage';

interface ProductModalProps {
  item: MenuItem;
  isFavorite: boolean;
  onToggleFavorite?: () => void;
  onClose: () => void;
  onAddToCart: (config: {
    item: MenuItem;
    size: SizeOption;
    sugarLevel: SugarLevel;
    iceLevel: IceLevel;
    notes: string;
    quantity: number;
  }) => void;
}

export function ProductModal({
  item,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [size, setSize] = useState<SizeOption>('Small');
  const [sugarLevel, setSugarLevel] = useState<SugarLevel>('Normal (100%)');
  const [iceLevel, setIceLevel] = useState<IceLevel>(item.isDrink ? 'Normal Ice' : 'No Ice');
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);

  const unitPrice = calculateUnitPrice(item.price, size, item.allowSize);
  const lineTotal = unitPrice * quantity;
  const maxQty = Math.max(1, item.stock || 1);
  const outOfStock = !item.available || item.stock <= 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (outOfStock) return;
    onAddToCart({ item, size, sugarLevel, iceLevel, notes, quantity });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#241E1A]/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#E5DCD0] shadow-xl animate-soft-reveal">
        <div className="relative aspect-[16/10] bg-[#EFE9DF]">
          <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
          <div className="absolute top-3 right-3 flex items-center gap-2">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                className="p-2.5 bg-[#FAF7F2]/95 text-[#241E1A] rounded-full hover:bg-white transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${isFavorite ? 'fill-[#8B261D] text-[#8B261D]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail produk"
              className="p-2.5 bg-[#FAF7F2]/95 text-[#241E1A] rounded-full hover:bg-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-xs text-[#695D53]">
              {item.category} · {outOfStock ? 'Stok Habis' : `Tersedia (${item.stock} porsi)`}
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-4">
              <h2 id="product-modal-title" className="font-display text-2xl font-semibold text-[#241E1A]">
                {item.name}
              </h2>
              <span className="text-lg font-semibold text-[#4A2E1B] tabular-nums shrink-0">
                {formatRupiah(unitPrice)}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#695D53] leading-relaxed">{item.description}</p>
          </div>

          {item.allowSize && (
            <fieldset className="space-y-2 border-t border-[#E5DCD0] pt-4">
              <legend className="text-sm font-semibold text-[#241E1A]">Pilihan Ukuran</legend>
              <div className="grid grid-cols-3 gap-2">
                {SIZE_OPTIONS.map((opt) => {
                  const delta = getSizeDelta(opt);
                  const active = size === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSize(opt)}
                      className={`py-2.5 px-3 text-left rounded-lg border text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#4A2E1B] text-[#FAF7F2] border-[#4A2E1B]'
                          : 'bg-white text-[#241E1A] border-[#E5DCD0] hover:border-[#4A2E1B]'
                      }`}
                    >
                      <span className="block font-medium">{opt}</span>
                      <span className={`block text-xs tabular-nums ${active ? 'text-[#E5DCD0]' : 'text-[#695D53]'}`}>
                        {delta > 0 ? `+${formatRupiah(delta)}` : 'Standar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {item.allowSugarIce && (
            <>
              <fieldset className="space-y-2 border-t border-[#E5DCD0] pt-4">
                <legend className="text-sm font-semibold text-[#241E1A]">Tingkat Gula</legend>
                <div className="grid grid-cols-2 gap-2">
                  {SUGAR_LEVELS.map((opt) => {
                    const active = sugarLevel === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSugarLevel(opt)}
                        className={`py-2 px-3 rounded-lg border text-sm text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#4A2E1B] text-[#FAF7F2] border-[#4A2E1B]'
                            : 'bg-white text-[#241E1A] border-[#E5DCD0] hover:border-[#4A2E1B]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2 border-t border-[#E5DCD0] pt-4">
                <legend className="text-sm font-semibold text-[#241E1A]">Tingkat Es / Suhu</legend>
                <div className="grid grid-cols-2 gap-2">
                  {ICE_LEVELS.map((opt) => {
                    const active = iceLevel === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setIceLevel(opt)}
                        className={`py-2 px-3 rounded-lg border text-sm text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#4A2E1B] text-[#FAF7F2] border-[#4A2E1B]'
                            : 'bg-white text-[#241E1A] border-[#E5DCD0] hover:border-[#4A2E1B]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}

          <div className="space-y-2 border-t border-[#E5DCD0] pt-4">
            <label htmlFor="product-custom-notes" className="block text-sm font-semibold text-[#241E1A]">
              Catatan Khusus (opsional)
            </label>
            <textarea
              id="product-custom-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="Contoh: pisahkan es, tanpa sedotan, sambal dipisah..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B] placeholder:text-[#9A8E82]"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 border-t border-[#E5DCD0]">
            <div className="flex items-center justify-between sm:justify-start gap-2 bg-white border border-[#E5DCD0] rounded-lg px-2 py-1.5">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Kurangi jumlah"
                className="p-2 text-[#241E1A] rounded hover:bg-[#EFE9DF] disabled:opacity-30 cursor-pointer"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                disabled={quantity >= maxQty || outOfStock}
                aria-label="Tambah jumlah"
                className="p-2 text-[#241E1A] rounded hover:bg-[#EFE9DF] disabled:opacity-30 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="submit"
              disabled={outOfStock}
              className="flex-1 py-3 px-5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:bg-[#B8ACA0] disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
            >
              {outOfStock
                ? 'Maaf, Menu Sedang Habis'
                : `Tambah ke Keranjang · ${formatRupiah(lineTotal)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
