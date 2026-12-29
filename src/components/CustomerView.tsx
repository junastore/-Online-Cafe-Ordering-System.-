import { useEffect, useState } from 'react';
import { Heart, LogOut, Package, Settings, User } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type MenuItem,
  type Order,
  type UserProfile,
} from '../types/cafe';
import { formatRupiah } from '../utils/pricing';
import { api, setCustomerToken } from '../lib/api';
import { SafeImage } from './SafeImage';

interface CustomerViewProps {
  user: UserProfile | null;
  menu: MenuItem[];
  onAuthChange: (user: UserProfile | null) => void;
  onTrackOrder: (orderNumber: string) => void;
  onSelectProduct: (item: MenuItem) => void;
  onToggleFavorite: (menuId: string) => void;
}

export function CustomerView({
  user,
  menu,
  onAuthChange,
  onTrackOrder,
  onSelectProduct,
  onToggleFavorite,
}: CustomerViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [dashTab, setDashTab] = useState<'orders' | 'favorites' | 'profile'>('orders');

  // Auth form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard states
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Profile edit states
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileAddress, setProfileAddress] = useState(user?.address || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phone);
      setProfileAddress(user.address);
      loadMyOrders();
    } else {
      setOrders([]);
    }
  }, [user?.id]);

  const loadMyOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await api.getMyOrders();
      setOrders(res.orders);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authTab === 'login') {
        const res = await api.login({ email, password });
        setCustomerToken(res.token);
        onAuthChange(res.user);
      } else {
        const res = await api.register({ name, email, phone, password });
        setCustomerToken(res.token);
        onAuthChange(res.user);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memproses akun.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setCustomerToken(null);
    onAuthChange(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const res = await api.updateProfile({
        name: profileName,
        phone: profilePhone,
        address: profileAddress,
      });
      onAuthChange(res.user);
      setProfileMsg('Informasi profil berhasil disimpan.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setProfileSaving(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-md mx-auto px-4 py-12 sm:py-16 animate-soft-reveal">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E5DCD0]">
          <p className="text-xs font-medium text-[#695D53]">Dashboard Pelanggan</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#241E1A]">
            {authTab === 'login' ? 'Masuk ke Akun Anda' : 'Daftar Pelanggan Baru'}
          </h1>
          <p className="mt-1.5 text-sm text-[#695D53]">
            Simpan riwayat pesanan, menu favorit, dan alamat pengiriman untuk checkout lebih cepat.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 p-1 bg-[#F2ECE3] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                authTab === 'login' ? 'bg-white text-[#241E1A] shadow-sm' : 'text-[#695D53]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError(null);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                authTab === 'register' ? 'bg-white text-[#241E1A] shadow-sm' : 'text-[#695D53]'
              }`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {authError && (
              <div className="p-3 rounded-lg bg-[#FDF2F0] border border-[#E6C5BF] text-xs text-[#8B261D]">
                {authError}
              </div>
            )}

            {authTab === 'register' && (
              <>
                <div>
                  <label htmlFor="cust-name" className="block text-xs font-medium text-[#241E1A] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                  />
                </div>
                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-[#241E1A] mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="cust-email" className="block text-xs font-medium text-[#241E1A] mb-1">
                Email
              </label>
              <input
                id="cust-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
              />
            </div>

            <div>
              <label htmlFor="cust-password" className="block text-xs font-medium text-[#241E1A] mb-1">
                Kata Sandi
              </label>
              <input
                id="cust-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 px-4 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 cursor-pointer"
            >
              {authLoading
                ? 'Memproses...'
                : authTab === 'login'
                ? 'Masuk'
                : 'Buat Akun'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const favoriteItems = menu.filter((m) => user.favoriteIds.includes(m.id));

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-soft-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#E5DCD0]">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#4A2E1B] text-[#FAF7F2] flex items-center justify-center shrink-0">
            <User className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#241E1A]">{user.name}</h1>
            <p className="text-xs text-[#695D53]">{user.email}{user.phone ? ` · ${user.phone}` : ''}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 border-b border-[#E5DCD0]">
        <button
          type="button"
          onClick={() => setDashTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            dashTab === 'orders' ? 'bg-[#4A2E1B] text-[#FAF7F2]' : 'text-[#695D53] hover:bg-[#F2ECE3]'
          }`}
        >
          <Package className="w-4 h-4" aria-hidden="true" />
          <span>Riwayat Pesanan ({orders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setDashTab('favorites')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            dashTab === 'favorites' ? 'bg-[#4A2E1B] text-[#FAF7F2]' : 'text-[#695D53] hover:bg-[#F2ECE3]'
          }`}
        >
          <Heart className="w-4 h-4" aria-hidden="true" />
          <span>Menu Favorit ({favoriteItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setDashTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            dashTab === 'profile' ? 'bg-[#4A2E1B] text-[#FAF7F2]' : 'text-[#695D53] hover:bg-[#F2ECE3]'
          }`}
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
          <span>Pengaturan Profil</span>
        </button>
      </div>

      {dashTab === 'orders' && (
        <div>
          {ordersLoading ? (
            <p className="text-sm text-[#695D53] py-10">Memuat riwayat pesanan...</p>
          ) : orders.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-2xl border border-[#E5DCD0]">
              <p className="font-display text-lg text-[#241E1A]">Belum ada pesanan</p>
              <p className="mt-1 text-sm text-[#695D53]">
                Pesanan yang Anda buat saat sudah login akan otomatis tersimpan di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="p-5 rounded-xl bg-white border border-[#E5DCD0] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[#695D53]">
                      <span className="font-mono font-medium text-[#241E1A]">{order.orderNumber}</span>
                      {' · '}
                      {new Date(order.createdAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {' · '}
                      {ORDER_STATUS_LABELS[order.orderStatus]}
                    </p>
                    <p className="mt-1 text-sm text-[#241E1A]">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-[#695D53]">
                      Pembayaran: {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-1.5">
                    <span className="text-base font-semibold text-[#4A2E1B] tabular-nums">
                      {formatRupiah(order.totalAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order.orderNumber)}
                      className="text-xs font-medium text-[#4A2E1B] underline cursor-pointer"
                    >
                      Lacak &amp; detail
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {dashTab === 'favorites' && (
        <div>
          {favoriteItems.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-2xl border border-[#E5DCD0]">
              <p className="font-display text-lg text-[#241E1A]">Belum ada menu favorit</p>
              <p className="mt-1 text-sm text-[#695D53]">
                Tekan ikon hati pada halaman menu untuk menyimpan minuman atau makanan kesukaan Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {favoriteItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-[#E5DCD0] overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#EFE9DF]">
                    <SafeImage src={item.imageUrl} alt={item.name} />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#695D53]">{item.category}</p>
                      <h3 className="text-sm font-semibold text-[#241E1A]">{item.name}</h3>
                      <p className="text-sm font-semibold text-[#4A2E1B] tabular-nums mt-1">
                        {formatRupiah(item.price)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="flex-1 py-2 text-xs font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg cursor-pointer"
                      >
                        Pesan
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        aria-label={`Hapus ${item.name} dari favorit`}
                        className="p-2 border border-[#E5DCD0] rounded-lg text-[#8B261D] hover:bg-[#FDF2F0] cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {dashTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-lg p-6 rounded-2xl bg-white border border-[#E5DCD0] space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-[#241E1A]">Pengaturan Informasi</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#241E1A] mb-1">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-[#241E1A] mb-1">
              Nomor WhatsApp
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="prof-address" className="block text-xs font-medium text-[#241E1A] mb-1">
              Alamat Pengiriman Default
            </label>
            <textarea
              id="prof-address"
              rows={3}
              value={profileAddress}
              onChange={(e) => setProfileAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
            />
          </div>
          {profileMsg && <p className="text-xs text-[#1E5631]">{profileMsg}</p>}
          <button
            type="submit"
            disabled={profileSaving}
            className="px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 cursor-pointer"
          >
            {profileSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </form>
      )}
    </section>
  );
}
