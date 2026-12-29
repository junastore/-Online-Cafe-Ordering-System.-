import { ArrowRight, Clock, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import { MENU_CATEGORIES, type MenuCategory, type MenuItem, type PromoCode, type PublicConfig } from '../types/cafe';
import { formatRupiah } from '../utils/pricing';
import { SafeImage } from './SafeImage';

interface LandingViewProps {
  config: PublicConfig | null;
  menu: MenuItem[];
  promos: PromoCode[];
  onOrderNow: () => void;
  onSelectCategory: (category: MenuCategory) => void;
  onSelectProduct: (item: MenuItem) => void;
}

export function LandingView({
  config,
  menu,
  promos,
  onOrderNow,
  onSelectCategory,
  onSelectProduct,
}: LandingViewProps) {
  const bestsellers = menu.filter((m) => m.isBestseller).slice(0, 6);
  const featuredPromo = promos[0] || null;
  const waUrl = `https://wa.me/${config?.whatsapp || '6281288990011'}?text=${encodeURIComponent(
    'Halo Kala & Kopi, saya ingin memesan atau bertanya tentang menu hari ini.'
  )}`;

  return (
    <div className="animate-soft-reveal">
      {/* Slim editorial promo bar (single line on all viewports) */}
      {featuredPromo && (
        <div className="bg-[#4A2E1B] text-[#FAF7F2] text-xs py-2 px-4 text-center truncate">
          <span className="font-medium">{featuredPromo.title}</span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            Kode <span className="font-mono font-medium underline">{featuredPromo.code}</span>
            <span className="hidden sm:inline"> saat checkout</span>
          </span>
        </div>
      )}

      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#695D53] tracking-wide">
              Kala &amp; Kopi · Kemang, Jakarta Selatan
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.12] font-semibold tracking-tight text-[#241E1A]">
              {config?.slogan || 'Seduhan tenang untuk hari yang hangat.'}
            </h1>
            <p className="mt-5 text-base text-[#695D53] leading-relaxed max-w-lg">
              {config?.description ||
                'Pesan kopi sangrai Nusantara, minuman non-kopi, teh artisan, dan sajian dapur hangat untuk makan di tempat, bawa pulang, atau diantar langsung.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOrderNow}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] transition-colors cursor-pointer"
              >
                <span>Pesan Sekarang</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#lokasi-kami"
                className="px-5 py-3 text-sm font-medium text-[#241E1A] border border-[#D8CEC2] rounded-lg hover:bg-[#F2ECE3] transition-colors"
              >
                Lihat Jam &amp; Lokasi
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[420px] rounded-2xl overflow-hidden bg-[#EFE9DF] border border-[#E5DCD0]">
              <SafeImage
                src={config?.heroImageUrl || '/src/assets/images/hero_cafe_signature_1798580454365.jpg'}
                alt="Meja kayu Kala & Kopi dengan es kopi susu gula aren, latte hangat, dan croissant mentega"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width quick info strip below hero */}
        <div className="mt-10 pt-8 border-t border-[#E5DCD0] grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#695D53]">Layanan Pemesanan</p>
            <p className="mt-1 font-medium text-[#241E1A]">Dine In · Take Away · Delivery</p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Pembayaran Online</p>
            <p className="mt-1 font-medium text-[#241E1A]">QRIS · Transfer · E-Wallet · COD</p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Jam Operasional</p>
            <p className="mt-1 font-medium text-[#241E1A]">{config?.hours || '07.30 – 22.00 WIB'}</p>
          </div>
          <div>
            <p className="text-xs text-[#695D53]">Gratis Ongkos Kirim</p>
            <p className="mt-1 font-medium text-[#241E1A] tabular-nums">
              Min. belanja {formatRupiah(config?.freeDeliveryMinSubtotal || 100000)}
            </p>
          </div>
        </div>
      </section>

      {/* Kategori Makanan & Minuman */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#E5DCD0]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#695D53]">Jelajahi Katalog</p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
              Kategori Menu
            </h2>
          </div>
          <button
            type="button"
            onClick={onOrderNow}
            className="text-sm font-medium text-[#4A2E1B] hover:underline self-start sm:self-auto cursor-pointer"
          >
            Lihat semua menu
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {MENU_CATEGORIES.map((category) => {
            const count = menu.filter((m) => m.category === category).length;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className="group text-left p-5 rounded-xl bg-white border border-[#E5DCD0] hover:border-[#4A2E1B] transition-all cursor-pointer"
              >
                <span className="block font-display text-lg font-semibold text-[#241E1A] group-hover:text-[#4A2E1B] transition-colors">
                  {category}
                </span>
                <span className="mt-1 block text-xs text-[#695D53] tabular-nums">
                  {count} pilihan menu
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Menu Terlaris */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E5DCD0]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#695D53]">Pilihan Pelanggan</p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
              Rekomendasi Terlaris
            </h2>
          </div>
          <button
            type="button"
            onClick={onOrderNow}
            className="text-sm font-medium text-[#4A2E1B] hover:underline self-start sm:self-auto cursor-pointer"
          >
            Pesan menu lainnya
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {bestsellers.map((item) => {
            const outOfStock = !item.available || item.stock <= 0;
            return (
              <article
                key={item.id}
                className="group bg-white rounded-xl border border-[#E5DCD0] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="text-left flex flex-col flex-1 cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#EFE9DF] overflow-hidden">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs text-[#695D53]">
                      {item.category} · {outOfStock ? 'Habis' : 'Favorit'}
                    </p>
                    <h3 className="mt-1 font-sans text-base font-semibold text-[#241E1A]">
                      {item.name}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#695D53] line-clamp-2 flex-1">
                      {item.description}
                    </p>
                    <div className="mt-4 pt-3 border-t border-[#F2ECE3] flex items-center justify-between">
                      <span className="text-[15px] font-semibold text-[#241E1A] tabular-nums">
                        {formatRupiah(item.price)}
                      </span>
                      <span className="text-xs font-medium text-[#4A2E1B] group-hover:underline">
                        {outOfStock ? 'Stok habis' : 'Pilih & pesan'}
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Promo Aktif */}
      {promos.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E5DCD0]">
          <div className="mb-8">
            <p className="text-xs font-medium text-[#695D53]">Penawaran Spesial</p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
              Promo Hari Ini
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {promos.slice(0, 3).map((promo) => (
              <div
                key={promo.id}
                className="p-6 rounded-xl bg-[#F2ECE3] border border-[#E5DCD0] flex flex-col justify-between"
              >
                <div>
                  <p className="font-mono text-xs font-medium text-[#4A2E1B] tracking-wider">
                    {promo.code}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#241E1A]">
                    {promo.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#695D53] leading-relaxed">{promo.description}</p>
                </div>
                <button
                  type="button"
                  onClick={onOrderNow}
                  className="mt-5 self-start text-sm font-medium text-[#4A2E1B] underline underline-offset-4 cursor-pointer"
                >
                  Pesan sekarang
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Testimoni & Lokasi */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E5DCD0]">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#695D53]">Cerita Pelanggan</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
            Testimoni
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(config?.testimonials || []).map((t) => (
            <blockquote
              key={t.id}
              className="p-6 rounded-xl bg-white border border-[#E5DCD0] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-0.5 text-[#8C5319] mb-3" aria-label={`Rating ${t.rating} dari 5`}>
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  ))}
                </div>
                <p className="text-sm text-[#241E1A] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              </div>
              <footer className="mt-5 pt-4 border-t border-[#F2ECE3]">
                <p className="text-sm font-semibold text-[#241E1A]">{t.name}</p>
                <p className="text-xs text-[#695D53]">{t.role}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      <section id="lokasi-kami" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E5DCD0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-medium text-[#695D53]">Kunjungi Kami</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
              Ruang singgah di jantung Kemang
            </h2>
            <p className="text-sm text-[#695D53] leading-relaxed max-w-md">
              Nikmati suasana tenang untuk bekerja, berbincang santai, atau sekadar mengambil kopi pagi sebelum beraktivitas.
            </p>
            <div className="pt-2 space-y-3 text-sm text-[#241E1A]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#4A2E1B] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {config?.address || 'Jl. Kemang Utara No. 28, Mampang Prapatan'},{' '}
                  {config?.city || 'Jakarta Selatan 12730'}
                </span>
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#4A2E1B] shrink-0" aria-hidden="true" />
                <span>{config?.hours || 'Setiap hari · 07.30 – 22.00 WIB'}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#4A2E1B] shrink-0" aria-hidden="true" />
                <span>{config?.phone || '+62 21 719 4480'}</span>
              </p>
            </div>
            <div className="pt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOrderNow}
                className="px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] transition-colors cursor-pointer"
              >
                Pesan Online
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Chat WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="p-8 rounded-2xl bg-[#F2ECE3] border border-[#E5DCD0] grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-medium text-[#695D53]">Senin – Jumat</p>
                <p className="mt-1 font-display text-xl font-semibold text-[#241E1A] tabular-nums">
                  07.30 – 22.00
                </p>
                <p className="mt-1 text-xs text-[#695D53]">Pesanan terakhir 21.30 WIB</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#695D53]">Sabtu – Minggu</p>
                <p className="mt-1 font-display text-xl font-semibold text-[#241E1A] tabular-nums">
                  08.00 – 23.00
                </p>
                <p className="mt-1 text-xs text-[#695D53]">Pesanan terakhir 22.30 WIB</p>
              </div>
              <div className="sm:col-span-2 pt-4 border-t border-[#E5DCD0]">
                <p className="text-xs font-medium text-[#695D53]">Email &amp; Media Sosial</p>
                <p className="mt-1 text-sm text-[#241E1A]">
                  {config?.email || 'halo@kaladankopi.id'} · {config?.instagram || '@kaladankopi.id'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
