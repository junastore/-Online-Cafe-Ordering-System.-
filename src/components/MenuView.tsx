import { Heart, Plus, Search, X } from 'lucide-react';
import { MENU_CATEGORIES, type MenuCategory, type MenuItem } from '../types/cafe';
import { formatRupiah } from '../utils/pricing';
import { SafeImage } from './SafeImage';

interface MenuViewProps {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
  selectedCategory: MenuCategory | 'Semua';
  searchQuery: string;
  favoriteIds: string[];
  isLoggedIn: boolean;
  onSelectCategory: (category: MenuCategory | 'Semua') => void;
  onSearchChange: (q: string) => void;
  onSelectProduct: (item: MenuItem) => void;
  onToggleFavorite: (menuId: string) => void;
  onRetry: () => void;
}

export function MenuView({
  items,
  loading,
  error,
  selectedCategory,
  searchQuery,
  favoriteIds,
  isLoggedIn,
  onSelectCategory,
  onSearchChange,
  onSelectProduct,
  onToggleFavorite,
  onRetry,
}: MenuViewProps) {
  const categories: Array<MenuCategory | 'Semua'> = ['Semua', ...MENU_CATEGORIES];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-soft-reveal">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs font-medium text-[#695D53]">Pesan Online</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#241E1A]">
            Katalog Menu
          </h1>
          <p className="mt-2 text-sm text-[#695D53] max-w-xl">
            Pilih menu untuk mengatur ukuran, tingkat gula, es, dan catatan khusus sesuai selera Anda.
          </p>
        </div>

        {/* Search bar */}
        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 text-[#695D53] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari kopi, matcha, rice bowl..."
            aria-label="Cari menu"
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B] placeholder:text-[#9A8E82]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#695D53] hover:text-[#241E1A] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter kategori menu"
        className="flex items-center gap-2 overflow-x-auto pb-3 mb-8 border-b border-[#E5DCD0]"
      >
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectCategory(cat)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#4A2E1B] text-[#FAF7F2]'
                  : 'bg-[#F2ECE3] text-[#695D53] hover:bg-[#E5DCD0] hover:text-[#241E1A]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-[#FDF2F0] border border-[#E6C5BF] flex items-center justify-between gap-4 text-sm text-[#8B261D]">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="font-medium underline cursor-pointer shrink-0"
          >
            Muat ulang
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-[#E5DCD0] overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-[#EFE9DF]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-20 bg-[#EFE9DF] rounded" />
                <div className="h-5 w-40 bg-[#EFE9DF] rounded" />
                <div className="h-4 w-full bg-[#F2ECE3] rounded" />
                <div className="h-4 w-24 bg-[#EFE9DF] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-[#E5DCD0]">
          <p className="font-display text-xl text-[#241E1A]">Menu tidak ditemukan</p>
          <p className="mt-2 text-sm text-[#695D53]">
            Tidak ada produk yang cocok dengan pencarian atau kategori ini.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectCategory('Semua');
            }}
            className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {items.map((item) => {
            const outOfStock = !item.available || item.stock <= 0;
            const isFav = favoriteIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`group bg-white rounded-xl border border-[#E5DCD0] overflow-hidden flex flex-col transition-all duration-200 ${
                  outOfStock ? 'opacity-75' : 'hover:-translate-y-0.5 hover:border-[#C9BCAD]'
                }`}
              >
                <div className="relative aspect-[4/3] bg-[#EFE9DF] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="w-full h-full block cursor-pointer"
                    aria-label={`Lihat detail ${item.name}`}
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className={`w-full h-full object-cover transition-transform duration-300 ${
                        outOfStock ? 'grayscale-[40%]' : 'group-hover:scale-[1.03]'
                      }`}
                    />
                  </button>
                  {isLoggedIn && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={isFav ? `Hapus ${item.name} dari favorit` : `Tambahkan ${item.name} ke favorit`}
                      className="absolute top-3 right-3 p-2 bg-[#FAF7F2]/90 rounded-full text-[#241E1A] hover:bg-white transition-colors cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-[#8B261D] text-[#8B261D]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#695D53]">
                    {item.category} ·{' '}
                    <span className={outOfStock ? 'text-[#8B261D] font-medium' : 'text-[#1E5631]'}>
                      {outOfStock ? 'Habis' : `Tersedia (${item.stock})`}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="mt-1 text-left cursor-pointer"
                  >
                    <h2 className="font-sans text-base font-semibold text-[#241E1A] group-hover:text-[#4A2E1B] transition-colors">
                      {item.name}
                    </h2>
                  </button>
                  <p className="mt-1.5 text-sm text-[#695D53] line-clamp-2 flex-1">
                    {item.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#F2ECE3] flex items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold text-[#241E1A] tabular-nums">
                      {formatRupiah(item.price)}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onSelectProduct(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:bg-[#C9BCAD] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{outOfStock ? 'Habis' : 'Tambah'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
