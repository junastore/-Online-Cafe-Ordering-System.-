import type { AppView, PublicConfig } from '../types/cafe';

interface FooterProps {
  config: PublicConfig | null;
  onNavigate: (view: AppView) => void;
}

export function Footer({ config, onNavigate }: FooterProps) {
  const waNumber = config?.whatsapp || '6281288990011';
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent('Halo Kala & Kopi, saya ingin bertanya tentang menu & pemesanan.')}`;

  return (
    <footer className="bg-[#241E1A] text-[#FAF7F2] border-t border-[#3B312B] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <p className="font-display text-2xl font-semibold tracking-tight">
            {config?.cafeName || 'Kala & Kopi'}
          </p>
          <p className="mt-3 text-sm text-[#D8CEC2] leading-relaxed max-w-xs">
            {config?.slogan || 'Seduhan tenang untuk hari yang hangat.'}
          </p>
        </div>

        <div className="text-sm space-y-2 text-[#D8CEC2]">
          <h3 className="font-sans text-xs font-semibold tracking-wide text-[#FAF7F2] mb-3">
            Lokasi &amp; Jam Operasional
          </h3>
          <p>{config?.address || 'Jl. Kemang Utara No. 28, Mampang Prapatan'}</p>
          <p>{config?.city || 'Jakarta Selatan 12730'}</p>
          <p className="pt-1">{config?.hours || 'Setiap hari · 07.30 – 22.00 WIB'}</p>
          <p>{config?.phone || '+62 21 719 4480'}</p>
        </div>

        <div className="text-sm space-y-2.5 text-[#D8CEC2]">
          <h3 className="font-sans text-xs font-semibold tracking-wide text-[#FAF7F2] mb-3">
            Akses Cepat
          </h3>
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="hover:text-[#FAF7F2] transition-colors cursor-pointer"
            >
              Jelajahi Menu
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="hover:text-[#FAF7F2] transition-colors cursor-pointer"
            >
              Lacak Pesanan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="hover:text-[#FAF7F2] transition-colors cursor-pointer"
            >
              Akun Pelanggan
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#FAF7F2] transition-colors"
            >
              Hubungi via WhatsApp
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-[#3B312B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A89B8C]">
          <span>&copy; {new Date().getFullYear()} {config?.cafeName || 'Kala & Kopi'}. Seluruh hak cipta dilindungi.</span>
          <span>{config?.instagram || '@kaladankopi.id'} · {config?.email || 'halo@kaladankopi.id'}</span>
        </div>
      </div>
    </footer>
  );
}
