import { useCallback, useEffect, useState } from 'react';
import {
  type AppView,
  type CartItem,
  type IceLevel,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderType,
  type PromoCode,
  type PublicConfig,
  type SizeOption,
  type SugarLevel,
  type UserProfile,
} from './types/cafe';
import { calculateUnitPrice, generateCartKey } from './utils/pricing';
import { api } from './lib/api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { LandingView } from './components/LandingView';
import { MenuView } from './components/MenuView';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { PaymentConfirmationView } from './components/PaymentConfirmationView';
import { TrackingView } from './components/TrackingView';
import { CustomerView } from './components/CustomerView';
import { AdminView } from './components/AdminView';

const CART_STORAGE_KEY = 'kala_kopi_cart_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | 'Semua'>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Cart & Order state
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>('take_away');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [cartNotes, setCartNotes] = useState('');

  // Modals / active orders
  const [activeProduct, setActiveProduct] = useState<MenuItem | null>(null);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);
  const [trackOrderNumber, setTrackOrderNumber] = useState('');

  // Customer session (kept in JS memory via api.ts)
  const [user, setUser] = useState<UserProfile | null>(null);

  // Feedback toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const fetchMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError(null);
    try {
      const res = await api.getMenu();
      setMenu(res.items);
    } catch (err) {
      setMenuError(err instanceof Error ? err.message : 'Gagal memuat menu.');
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => {});
    api.getPublicPromos().then((r) => setPromos(r.promos)).catch(() => {});
    fetchMenu();
  }, [fetchMenu]);

  const navigate = (nextView: AppView) => {
    setToast(null);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = ({
    item,
    size,
    sugarLevel,
    iceLevel,
    notes,
    quantity,
  }: {
    item: MenuItem;
    size: SizeOption;
    sugarLevel: SugarLevel;
    iceLevel: IceLevel;
    notes: string;
    quantity: number;
  }) => {
    const unitPrice = calculateUnitPrice(item.price, size, item.allowSize);
    const key = generateCartKey(item.id, size, sugarLevel, iceLevel, notes);

    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === key);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === key
            ? { ...c, quantity: Math.min(item.stock, c.quantity + quantity) }
            : c
        );
      }
      return [
        ...prev,
        {
          cartKey: key,
          menuId: item.id,
          name: item.name,
          category: item.category,
          imageUrl: item.imageUrl,
          basePrice: item.price,
          unitPrice,
          quantity,
          size: item.allowSize ? size : 'Small',
          sugarLevel,
          iceLevel,
          notes: notes.trim(),
          isDrink: item.isDrink,
        },
      ];
    });
    showToast(`${quantity}x ${item.name} ditambahkan ke keranjang.`);
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((c) => c.cartKey !== cartKey));
  };

  const handleToggleFavorite = async (menuId: string) => {
    if (!user) {
      showToast('Silakan masuk ke akun untuk menyimpan menu favorit.');
      navigate('account');
      return;
    }
    try {
      const res = await api.toggleFavorite(menuId);
      setUser((prev) => (prev ? { ...prev, favoriteIds: res.favoriteIds } : prev));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit.');
    }
  };

  const handleOrderCreated = (order: Order) => {
    setLatestOrder(order);
    setCart([]);
    setAppliedPromo(null);
    setCartNotes('');
    fetchMenu(); // refresh deducted stock
    navigate('payment');
  };

  const handleTrackOrder = (orderNumber: string) => {
    setTrackOrderNumber(orderNumber);
    navigate('track');
  };

  const filteredMenu = menu.filter((item) => {
    const matchCategory = selectedCategory === 'Semua' || item.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#241E1A]">
      <Header
        activeView={view}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {view === 'home' && (
          <LandingView
            config={config}
            menu={menu}
            promos={promos}
            onOrderNow={() => navigate('menu')}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              navigate('menu');
            }}
            onSelectProduct={setActiveProduct}
          />
        )}

        {view === 'menu' && (
          <MenuView
            items={filteredMenu}
            loading={menuLoading}
            error={menuError}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            favoriteIds={user?.favoriteIds || []}
            isLoggedIn={Boolean(user)}
            onSelectCategory={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onSelectProduct={setActiveProduct}
            onToggleFavorite={handleToggleFavorite}
            onRetry={fetchMenu}
          />
        )}

        {view === 'checkout' && (
          <CheckoutView
            items={cart}
            orderType={orderType}
            appliedPromo={appliedPromo}
            cartNotes={cartNotes}
            user={user}
            onChangeOrderType={setOrderType}
            onBackToMenu={() => navigate('menu')}
            onOrderCreated={handleOrderCreated}
          />
        )}

        {view === 'payment' && latestOrder && (
          <PaymentConfirmationView
            order={latestOrder}
            config={config}
            onOrderUpdated={setLatestOrder}
            onTrackOrder={handleTrackOrder}
            onBackToMenu={() => navigate('menu')}
          />
        )}

        {view === 'track' && (
          <TrackingView initialOrderNumber={trackOrderNumber} config={config} />
        )}

        {view === 'account' && (
          <CustomerView
            user={user}
            menu={menu}
            onAuthChange={setUser}
            onTrackOrder={handleTrackOrder}
            onSelectProduct={setActiveProduct}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {view === 'admin' && (
          <AdminView
            config={config}
            menu={menu}
            onRefreshMenu={fetchMenu}
          />
        )}
      </main>

      <Footer config={config} onNavigate={navigate} />

      {activeProduct && (
        <ProductModal
          item={activeProduct}
          isFavorite={Boolean(user?.favoriteIds.includes(activeProduct.id))}
          onToggleFavorite={user ? () => handleToggleFavorite(activeProduct.id) : undefined}
          onClose={() => setActiveProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        orderType={orderType}
        appliedPromo={appliedPromo}
        cartNotes={cartNotes}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onApplyPromo={setAppliedPromo}
        onChangeNotes={setCartNotes}
        onCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0 z-50 px-4 py-2.5 text-sm font-medium bg-[#241E1A] text-[#FAF7F2] rounded-lg shadow-lg animate-soft-reveal"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
