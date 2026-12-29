import { useEffect, useState } from 'react';
import {
  BarChart3,
  Coffee,
  Download,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type AdminDashboardData,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderStatus,
  type PaymentStatus,
  type PromoCode,
  type PublicConfig,
  type SalesReport,
  type UserProfile,
} from '../types/cafe';
import {
  buildWhatsAppOrderUrl,
  formatRupiah,
  getNextOrderStatus,
  getRelevantStatusFlow,
} from '../utils/pricing';
import { api, getAdminToken, setAdminToken } from '../lib/api';
import { SafeImage } from './SafeImage';
import { ReceiptModal } from './ReceiptModal';

interface AdminViewProps {
  config: PublicConfig | null;
  menu: MenuItem[];
  onRefreshMenu: () => void;
}

type AdminTab = 'overview' | 'orders' | 'menu' | 'promos' | 'reports' | 'customers';

export function AdminView({ config, menu, onRefreshMenu }: AdminViewProps) {
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    mode: 'env' | 'db' | 'unclaimed';
  } | null>(null);
  const [isAuthed, setIsAuthed] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [customers, setCustomers] = useState<
    Array<UserProfile & { orderCount: number; totalSpent: number }>
  >([]);
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [report, setReport] = useState<SalesReport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Menu Editor state
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [showMenuForm, setShowMenuForm] = useState(false);
  const [mName, setMName] = useState('');
  const [mCategory, setMCategory] = useState<MenuCategory>('Coffee');
  const [mDesc, setMDesc] = useState('');
  const [mPrice, setMPrice] = useState('28000');
  const [mStock, setMStock] = useState('20');
  const [mImage, setMImage] = useState('');
  const [mAvailable, setMAvailable] = useState(true);
  const [mBestseller, setMBestseller] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Promo Editor state
  const [pCode, setPCode] = useState('');
  const [pTitle, setPTitle] = useState('');
  const [pType, setPType] = useState<'percent' | 'fixed' | 'free_delivery'>('percent');
  const [pValue, setPValue] = useState('10');
  const [pMin, setPMin] = useState('50000');
  const [pMax, setPMax] = useState('20000');

  useEffect(() => {
    api
      .getAdminStatus()
      .then((s) => setAdminStatus(s))
      .catch(() => setAdminStatus({ configured: true, mode: 'db' }));
  }, []);

  const loadAllAdminData = async (period = reportPeriod) => {
    try {
      const [d, o, p, c, r] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminOrders(),
        api.getAdminPromos(),
        api.getAdminCustomers(),
        api.getAdminReports(period),
      ]);
      setDashboard(d);
      setOrders(o.orders);
      setPromos(p.promos);
      setCustomers(c.customers);
      setReport(r);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401 || status === 403) {
        setAdminToken(null);
        setIsAuthed(false);
      } else {
        setNotice(err instanceof Error ? err.message : 'Gagal memuat data admin.');
      }
    }
  };

  useEffect(() => {
    if (isAuthed) {
      loadAllAdminData(reportPeriod);
    }
  }, [isAuthed, reportPeriod]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (adminStatus && !adminStatus.configured) {
        if (password.length < 8) {
          throw new Error('Kata sandi admin minimal 8 karakter.');
        }
        if (password !== confirmPassword) {
          throw new Error('Konfirmasi kata sandi tidak cocok.');
        }
        const res = await api.setupAdmin(password);
        setAdminToken(res.token);
        setAdminStatus({ configured: true, mode: 'db' });
        setIsAuthed(true);
      } else {
        const res = await api.loginAdmin(password);
        setAdminToken(res.token);
        setIsAuthed(true);
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Akses admin ditolak.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setIsAuthed(false);
  };

  const openNewMenuForm = () => {
    setEditingMenu(null);
    setMName('');
    setMCategory('Coffee');
    setMDesc('');
    setMPrice('28000');
    setMStock('20');
    setMImage('');
    setMAvailable(true);
    setMBestseller(false);
    setShowMenuForm(true);
  };

  const openEditMenuForm = (item: MenuItem) => {
    setEditingMenu(item);
    setMName(item.name);
    setMCategory(item.category);
    setMDesc(item.description);
    setMPrice(String(item.price));
    setMStock(String(item.stock));
    setMImage(item.imageUrl);
    setMAvailable(item.available);
    setMBestseller(item.isBestseller);
    setShowMenuForm(true);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 2 MB.');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const res = await api.uploadImage(dataUrl);
        setMImage(res.url);
        showToast('Foto produk berhasil diunggah.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: mName.trim(),
        category: mCategory,
        description: mDesc.trim(),
        price: Number(mPrice),
        stock: Number(mStock),
        imageUrl: mImage,
        available: mAvailable,
        isBestseller: mBestseller,
      };
      if (editingMenu) {
        await api.updateMenuItem(editingMenu.id, payload);
        showToast(`Menu "${mName}" berhasil diperbarui.`);
      } else {
        await api.createMenuItem(payload);
        showToast(`Menu "${mName}" berhasil ditambahkan.`);
      }
      setShowMenuForm(false);
      onRefreshMenu();
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    }
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    try {
      await api.deleteMenuItem(item.id);
      showToast(`Menu "${item.name}" telah dihapus.`);
      onRefreshMenu();
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus }
  ) => {
    try {
      await api.updateOrderStatus(orderId, payload);
      showToast('Status pesanan berhasil diperbarui.');
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPromo({
        code: pCode,
        title: pTitle || pCode,
        description:
          pType === 'free_delivery'
            ? `Gratis ongkir minimal belanja ${formatRupiah(Number(pMin))}.`
            : pType === 'percent'
            ? `Diskon ${pValue}% maks ${formatRupiah(Number(pMax))}.`
            : `Potongan ${formatRupiah(Number(pValue))} min. ${formatRupiah(Number(pMin))}.`,
        discountType: pType,
        discountValue: Number(pValue),
        minSubtotal: Number(pMin),
        maxDiscount: Number(pMax),
        active: true,
      });
      setPCode('');
      setPTitle('');
      showToast('Kode promo baru berhasil ditambahkan.');
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat promo.');
    }
  };

  const handleTogglePromo = async (promo: PromoCode) => {
    try {
      await api.updatePromo(promo.id, { active: !promo.active });
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui promo.');
    }
  };

  const handleDeletePromo = async (promo: PromoCode) => {
    try {
      await api.deletePromo(promo.id);
      await loadAllAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus promo.');
    }
  };

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Periode', 'Jumlah Pesanan', 'Pesanan Selesai', 'Pendapatan (IDR)'],
      ...report.buckets.map((b) => [b.label, String(b.orders), String(b.completedOrders), String(b.revenue)]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-kala-kopi-${report.period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthed) {
    const isSetup = adminStatus && !adminStatus.configured;
    return (
      <section className="max-w-md mx-auto px-4 py-14 animate-soft-reveal">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E5DCD0] space-y-5">
          <div>
            <p className="text-xs font-medium text-[#695D53]">Panel Pengelola</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#241E1A]">
              {isSetup ? 'Aktivasi Kata Sandi Admin' : 'Login Admin'}
            </h1>
            <p className="mt-1.5 text-sm text-[#695D53]">
              {isSetup
                ? 'Buat kata sandi pemilik cafe untuk pertama kali guna mengamankan Dashboard Admin.'
                : 'Masukkan kata sandi admin untuk mengelola menu, pesanan masuk, promo, dan laporan penjualan.'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authError && (
              <div className="p-3 rounded-lg bg-[#FDF2F0] border border-[#E6C5BF] text-xs text-[#8B261D]">
                {authError}
              </div>
            )}

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#241E1A] mb-1">
                {isSetup ? 'Kata Sandi Admin Baru (min. 8 karakter)' : 'Kata Sandi Admin'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
              />
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-medium text-[#241E1A] mb-1"
                >
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg focus:border-[#4A2E1B]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 px-4 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] disabled:opacity-60 cursor-pointer"
            >
              {authLoading ? 'Memverifikasi...' : isSetup ? 'Aktifkan & Masuk Dashboard' : 'Masuk Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const maxBucketRevenue = Math.max(
    1,
    ...(report?.buckets.map((b) => b.revenue) || [1])
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
    { id: 'menu', label: 'Menu', icon: Coffee },
    { id: 'promos', label: 'Promo', icon: Tag },
    { id: 'reports', label: 'Laporan', icon: BarChart3 },
    { id: 'customers', label: 'Pelanggan', icon: Users },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-soft-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-[#E5DCD0]">
        <div>
          <p className="text-xs font-medium text-[#695D53]">Dashboard Admin</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#241E1A]">
            Operasional Kala &amp; Kopi
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {notice && (
            <span className="text-xs font-medium text-[#1E5631] bg-[#EDF5EF] px-3 py-1.5 rounded-lg border border-[#C6DFCD]">
              {notice}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Nav */}
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((n) => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setTab(n.id)}
                  className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#4A2E1B] text-[#FAF7F2]'
                      : 'text-[#695D53] hover:bg-[#F2ECE3] hover:text-[#241E1A]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{n.label}</span>
                  {n.id === 'orders' && dashboard && dashboard.kpis.pendingOrders > 0 && (
                    <span className="ml-auto text-xs tabular-nums opacity-80">
                      ({dashboard.kpis.pendingOrders})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 min-w-0">
          {tab === 'overview' && dashboard && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-white border border-[#E5DCD0]">
                  <p className="text-xs text-[#695D53]">Total Pendapatan</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                    {formatRupiah(dashboard.kpis.totalRevenue)}
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5DCD0]">
                  <p className="text-xs text-[#695D53]">Total Pesanan</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                    {dashboard.kpis.totalOrders}
                  </p>
                  <p className="mt-1 text-xs text-[#8C5319] tabular-nums">
                    {dashboard.kpis.pendingOrders} aktif
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5DCD0]">
                  <p className="text-xs text-[#695D53]">Pelanggan Terdaftar</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                    {dashboard.kpis.totalCustomers}
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5DCD0]">
                  <p className="text-xs text-[#695D53]">Rata-rata Transaksi</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                    {formatRupiah(dashboard.kpis.averageOrderValue)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-white border border-[#E5DCD0]">
                  <h2 className="font-sans text-sm font-semibold text-[#241E1A] mb-4">
                    Produk Terlaris
                  </h2>
                  <ul className="divide-y divide-[#F2ECE3] text-sm">
                    {dashboard.bestsellers.map((b) => (
                      <li key={b.menuId} className="py-2.5 flex justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#241E1A] truncate">{b.name}</p>
                          <p className="text-xs text-[#695D53]">{b.category} · {b.qtySold} terjual</p>
                        </div>
                        <span className="font-medium text-[#4A2E1B] tabular-nums shrink-0">
                          {formatRupiah(b.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 rounded-xl bg-white border border-[#E5DCD0]">
                  <h2 className="font-sans text-sm font-semibold text-[#241E1A] mb-4">
                    Perhatian Stok Menipis (≤ 5)
                  </h2>
                  {dashboard.lowStockItems.length === 0 ? (
                    <p className="text-sm text-[#695D53]">Semua stok menu dalam kondisi aman.</p>
                  ) : (
                    <ul className="divide-y divide-[#F2ECE3] text-sm">
                      {dashboard.lowStockItems.map((item) => (
                        <li key={item.id} className="py-2.5 flex justify-between items-center gap-3">
                          <div>
                            <p className="font-medium text-[#241E1A]">{item.name}</p>
                            <p className="text-xs text-[#695D53]">{item.category}</p>
                          </div>
                          <span className={`text-xs font-semibold tabular-nums ${item.stock === 0 ? 'text-[#8B261D]' : 'text-[#8C5319]'}`}>
                            {item.stock === 0 ? 'Habis' : `Sisa ${item.stock}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <p className="text-sm text-[#695D53] py-10">Belum ada pesanan masuk.</p>
              ) : (
                orders.map((order) => {
                  const next = getNextOrderStatus(order.orderStatus, order.orderType);
                  const flow = getRelevantStatusFlow(order.orderType);
                  return (
                    <div
                      key={order.id}
                      className="p-5 rounded-xl bg-white border border-[#E5DCD0] space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-[#695D53]">
                            <span className="font-mono font-semibold text-[#241E1A]">
                              {order.orderNumber}
                            </span>
                            {' · '}
                            {new Date(order.createdAt).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#241E1A]">
                            {order.customerName} · {ORDER_TYPE_LABELS[order.orderType]}
                            {order.tableNumber ? ` (Meja ${order.tableNumber})` : ''}
                          </p>
                          {order.deliveryAddress && (
                            <p className="text-xs text-[#695D53] mt-0.5">{order.deliveryAddress}</p>
                          )}
                          <p className="mt-2 text-xs text-[#241E1A]">
                            {order.items.map((i) => `${i.quantity}x ${i.name} (${i.size})`).join(', ')}
                          </p>
                          {order.paymentReference && (
                            <p className="mt-1 text-xs text-[#1E5631]">
                              Ref pembayaran: {order.paymentReference}
                            </p>
                          )}
                        </div>
                        <div className="sm:text-right shrink-0">
                          <p className="text-base font-semibold text-[#4A2E1B] tabular-nums">
                            {formatRupiah(order.totalAmount)}
                          </p>
                          <p className="text-xs text-[#695D53]">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#F2ECE3] flex flex-wrap items-center gap-3">
                        <select
                          aria-label={`Ubah status pesanan ${order.orderNumber}`}
                          value={order.orderStatus}
                          onChange={(e) =>
                            handleUpdateOrder(order.id, {
                              orderStatus: e.target.value as OrderStatus,
                            })
                          }
                          className="px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                        >
                          {flow.map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Ubah status pembayaran ${order.orderNumber}`}
                          value={order.paymentStatus}
                          onChange={(e) =>
                            handleUpdateOrder(order.id, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          className="px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                        >
                          {(['unpaid', 'verification_pending', 'paid', 'failed'] as PaymentStatus[]).map(
                            (ps) => (
                              <option key={ps} value={ps}>
                                Bayar: {PAYMENT_STATUS_LABELS[ps]}
                              </option>
                            )
                          )}
                        </select>

                        {next && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrder(order.id, { orderStatus: next })}
                            className="px-3.5 py-1.5 text-xs font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] cursor-pointer"
                          >
                            Lanjut: {ORDER_STATUS_LABELS[next]}
                          </button>
                        )}

                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#241E1A] border border-[#D8CEC2] rounded-lg hover:bg-[#F2ECE3] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cetak Struk</span>
                          </button>
                          <a
                            href={buildWhatsAppOrderUrl(order, order.whatsapp || config?.whatsapp || '6281288990011')}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1E5631] border border-[#C6DFCD] rounded-lg hover:bg-[#EDF5EF]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>WA</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'menu' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-[#695D53] tabular-nums">{menu.length} produk terdaftar</p>
                <button
                  type="button"
                  onClick={openNewMenuForm}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg hover:bg-[#331E11] cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Menu</span>
                </button>
              </div>

              {showMenuForm && (
                <form
                  onSubmit={handleSaveMenu}
                  className="p-6 rounded-xl bg-white border border-[#E5DCD0] space-y-4"
                >
                  <h2 className="font-display text-xl font-semibold text-[#241E1A]">
                    {editingMenu ? `Edit: ${editingMenu.name}` : 'Tambah Produk Baru'}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="m-name" className="block text-xs font-medium text-[#241E1A] mb-1">
                        Nama Produk *
                      </label>
                      <input
                        id="m-name"
                        type="text"
                        required
                        value={mName}
                        onChange={(e) => setMName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-cat" className="block text-xs font-medium text-[#241E1A] mb-1">
                        Kategori
                      </label>
                      <select
                        id="m-cat"
                        value={mCategory}
                        onChange={(e) => setMCategory(e.target.value as MenuCategory)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                      >
                        {MENU_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="m-price" className="block text-xs font-medium text-[#241E1A] mb-1">
                        Harga (Rp) *
                      </label>
                      <input
                        id="m-price"
                        type="number"
                        required
                        min={1000}
                        value={mPrice}
                        onChange={(e) => setMPrice(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-stock" className="block text-xs font-medium text-[#241E1A] mb-1">
                        Stok *
                      </label>
                      <input
                        id="m-stock"
                        type="number"
                        required
                        min={0}
                        value={mStock}
                        onChange={(e) => setMStock(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="m-desc" className="block text-xs font-medium text-[#241E1A] mb-1">
                      Deskripsi
                    </label>
                    <textarea
                      id="m-desc"
                      rows={2}
                      value={mDesc}
                      onChange={(e) => setMDesc(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#241E1A]">
                      Foto Produk (upload file PNG/JPG/WEBP maks. 2 MB atau isi URL)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                      <input
                        type="text"
                        value={mImage}
                        onChange={(e) => setMImage(e.target.value)}
                        placeholder="/src/assets/images/... atau URL https://"
                        className="flex-1 w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                      />
                      <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#EFE9DF] text-[#241E1A] rounded-lg hover:bg-[#E5DCD0] cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uploading ? 'Mengunggah...' : 'Upload Foto'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadFile}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm text-[#241E1A]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mAvailable}
                        onChange={(e) => setMAvailable(e.target.checked)}
                      />
                      <span>Tersedia untuk dipesan</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mBestseller}
                        onChange={(e) => setMBestseller(e.target.checked)}
                      />
                      <span>Tampilkan sebagai Rekomendasi Terlaris</span>
                    </label>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg cursor-pointer"
                    >
                      Simpan Produk
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMenuForm(false)}
                      className="px-5 py-2.5 text-sm font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white rounded-xl border border-[#E5DCD0] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FAF7F2] border-b border-[#E5DCD0] text-xs text-[#695D53]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Produk</th>
                        <th className="py-3 px-4 font-medium">Kategori</th>
                        <th className="py-3 px-4 font-medium text-right">Harga</th>
                        <th className="py-3 px-4 font-medium text-right">Stok</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE3]">
                      {menu.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EFE9DF] shrink-0">
                                <SafeImage src={item.imageUrl} alt={item.name} />
                              </div>
                              <span className="font-medium text-[#241E1A]">{item.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#695D53]">{item.category}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{formatRupiah(item.price)}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{item.stock}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-xs font-medium ${
                                item.available && item.stock > 0 ? 'text-[#1E5631]' : 'text-[#8B261D]'
                              }`}
                            >
                              {item.available && item.stock > 0 ? 'Tersedia' : 'Habis'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditMenuForm(item)}
                              aria-label={`Edit ${item.name}`}
                              className="p-1.5 text-[#695D53] hover:text-[#241E1A] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMenu(item)}
                              aria-label={`Hapus ${item.name}`}
                              className="p-1.5 text-[#695D53] hover:text-[#8B261D] cursor-pointer ml-1"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'promos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePromo}
                className="p-6 rounded-xl bg-white border border-[#E5DCD0] space-y-4"
              >
                <h2 className="font-display text-lg font-semibold text-[#241E1A]">Buat Promo Baru</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    required
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value.toUpperCase())}
                    placeholder="Kode (mis. NGOPI15)"
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg font-mono uppercase"
                  />
                  <input
                    type="text"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="Judul promo"
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                  />
                  <select
                    value={pType}
                    onChange={(e) => setPType(e.target.value as typeof pType)}
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg"
                  >
                    <option value="percent">Diskon Persen (%)</option>
                    <option value="fixed">Potongan Tetap (Rp)</option>
                    <option value="free_delivery">Gratis Ongkir</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={pValue}
                    onChange={(e) => setPValue(e.target.value)}
                    placeholder="Nilai diskon"
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    value={pMin}
                    onChange={(e) => setPMin(e.target.value)}
                    placeholder="Min. belanja (Rp)"
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    value={pMax}
                    onChange={(e) => setPMax(e.target.value)}
                    placeholder="Maks. diskon (Rp)"
                    className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DCD0] rounded-lg tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium bg-[#4A2E1B] text-[#FAF7F2] rounded-lg cursor-pointer"
                >
                  Simpan Promo
                </button>
              </form>

              <div className="space-y-3">
                {promos.map((promo) => (
                  <div
                    key={promo.id}
                    className="p-5 rounded-xl bg-white border border-[#E5DCD0] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#4A2E1B]">
                        {promo.code}{' '}
                        <span className="font-sans font-normal text-xs text-[#695D53]">
                          · Dipakai {promo.usageCount}x · Min. {formatRupiah(promo.minSubtotal)}
                        </span>
                      </p>
                      <p className="text-sm font-medium text-[#241E1A] mt-0.5">{promo.title}</p>
                      <p className="text-xs text-[#695D53]">{promo.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePromo(promo)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          promo.active
                            ? 'bg-[#EDF5EF] border-[#C6DFCD] text-[#1E5631]'
                            : 'bg-[#F2ECE3] border-[#D8CEC2] text-[#695D53]'
                        }`}
                      >
                        {promo.active ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePromo(promo)}
                        aria-label={`Hapus promo ${promo.code}`}
                        className="p-2 text-[#695D53] hover:text-[#8B261D] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reports' && report && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-1 p-1 bg-[#F2ECE3] rounded-lg">
                  {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPeriod(p)}
                      className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        reportPeriod === p ? 'bg-white text-[#241E1A] shadow-sm' : 'text-[#695D53]'
                      }`}
                    >
                      {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D8CEC2] text-[#241E1A] rounded-lg hover:bg-[#F2ECE3] cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </div>

              {/* Clean CSS Bar Chart */}
              <div className="p-6 rounded-xl bg-white border border-[#E5DCD0] space-y-5">
                <div className="flex flex-wrap justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#695D53]">Total Pendapatan</p>
                    <p className="font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                      {formatRupiah(report.totalRevenue)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#695D53]">Transaksi Valid / Selesai</p>
                    <p className="font-display text-2xl font-semibold text-[#241E1A] tabular-nums">
                      {report.totalOrders} / {report.completedOrders}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {report.buckets.map((bucket) => {
                    const widthPct = Math.max(4, Math.round((bucket.revenue / maxBucketRevenue) * 100));
                    return (
                      <div key={bucket.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-mono text-[#241E1A]">{bucket.label}</span>
                          <span className="text-[#695D53] tabular-nums">
                            {bucket.orders} pesanan · <strong className="text-[#241E1A]">{formatRupiah(bucket.revenue)}</strong>
                          </span>
                        </div>
                        <div className="h-3 bg-[#F2ECE3] rounded overflow-hidden">
                          <div
                            className="h-full bg-[#4A2E1B] rounded"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Transaction History */}
              <div className="bg-white rounded-xl border border-[#E5DCD0] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5DCD0]">
                  <h2 className="font-sans text-sm font-semibold text-[#241E1A]">Riwayat Transaksi</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FAF7F2] text-xs text-[#695D53] border-b border-[#E5DCD0]">
                      <tr>
                        <th className="py-3 px-4 font-medium">No. Pesanan</th>
                        <th className="py-3 px-4 font-medium">Pelanggan</th>
                        <th className="py-3 px-4 font-medium">Layanan</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium text-right">Struk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE3]">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-mono text-xs">{o.orderNumber}</td>
                          <td className="py-3 px-4">{o.customerName}</td>
                          <td className="py-3 px-4 text-[#695D53]">{ORDER_TYPE_LABELS[o.orderType]}</td>
                          <td className="py-3 px-4 text-xs">{ORDER_STATUS_LABELS[o.orderStatus]}</td>
                          <td className="py-3 px-4 text-right tabular-nums font-medium">
                            {formatRupiah(o.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(o)}
                              aria-label={`Cetak struk ${o.orderNumber}`}
                              className="p-1.5 text-[#4A2E1B] hover:bg-[#F2ECE3] rounded cursor-pointer"
                            >
                              <Printer className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="bg-white rounded-xl border border-[#E5DCD0] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5DCD0]">
                <h2 className="font-sans text-sm font-semibold text-[#241E1A]">
                  Daftar Pelanggan ({customers.length})
                </h2>
              </div>
              {customers.length === 0 ? (
                <p className="p-8 text-sm text-[#695D53]">
                  Belum ada pelanggan yang mendaftar akun.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FAF7F2] text-xs text-[#695D53] border-b border-[#E5DCD0]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama</th>
                        <th className="py-3 px-4 font-medium">Email</th>
                        <th className="py-3 px-4 font-medium">WhatsApp</th>
                        <th className="py-3 px-4 font-medium text-right">Pesanan</th>
                        <th className="py-3 px-4 font-medium text-right">Total Belanja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE3]">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-medium">{c.name}</td>
                          <td className="py-3 px-4 text-[#695D53]">{c.email}</td>
                          <td className="py-3 px-4 tabular-nums">{c.phone || '-'}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{c.orderCount}</td>
                          <td className="py-3 px-4 text-right tabular-nums font-medium">
                            {formatRupiah(c.totalSpent)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          config={config}
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </div>
  );
}
