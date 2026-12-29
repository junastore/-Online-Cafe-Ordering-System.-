export type MenuCategory =
  | 'Coffee'
  | 'Non Coffee'
  | 'Tea'
  | 'Makanan Berat'
  | 'Snack'
  | 'Dessert'
  | 'Minuman Dingin'
  | 'Menu Spesial';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Coffee',
  'Non Coffee',
  'Tea',
  'Makanan Berat',
  'Snack',
  'Dessert',
  'Minuman Dingin',
  'Menu Spesial',
];

export type SizeOption = 'Small' | 'Medium' | 'Large';
export type SugarLevel = 'Normal (100%)' | 'Less Sugar (70%)' | 'Half Sugar (50%)' | 'No Sugar (0%)';
export type IceLevel = 'Normal Ice' | 'Less Ice' | 'No Ice' | 'Hot (Hangat)';

export const SIZE_OPTIONS: SizeOption[] = ['Small', 'Medium', 'Large'];
export const SUGAR_LEVELS: SugarLevel[] = [
  'Normal (100%)',
  'Less Sugar (70%)',
  'Half Sugar (50%)',
  'No Sugar (0%)',
];
export const ICE_LEVELS: IceLevel[] = [
  'Normal Ice',
  'Less Ice',
  'No Ice',
  'Hot (Hangat)',
];

export type OrderType = 'dine_in' | 'take_away' | 'delivery';

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  dine_in: 'Dine In (Makan di Tempat)',
  take_away: 'Take Away (Bawa Pulang)',
  delivery: 'Delivery (Pesan Antar)',
};

export type PaymentMethod = 'qris' | 'bank_transfer' | 'ewallet' | 'cod';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  qris: 'QRIS',
  bank_transfer: 'Transfer Bank',
  ewallet: 'E-Wallet',
  cod: 'Bayar Tunai / COD',
};

export type PaymentStatus = 'unpaid' | 'verification_pending' | 'paid' | 'failed';

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Belum Dibayar',
  verification_pending: 'Menunggu Verifikasi',
  paid: 'Lunas',
  failed: 'Gagal',
};

export type OrderStatus =
  | 'waiting_confirmation'
  | 'accepted'
  | 'processing'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'completed';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  waiting_confirmation: 'Menunggu Konfirmasi',
  accepted: 'Pesanan Diterima',
  processing: 'Sedang Diproses',
  preparing: 'Sedang Disiapkan',
  ready_for_pickup: 'Siap Diambil',
  out_for_delivery: 'Sedang Dikirim',
  completed: 'Pesanan Selesai',
};

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'waiting_confirmation',
  'accepted',
  'processing',
  'preparing',
  'ready_for_pickup',
  'out_for_delivery',
  'completed',
];

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  imageUrl: string;
  available: boolean;
  stock: number;
  isBestseller: boolean;
  isDrink: boolean;
  allowSize: boolean;
  allowSugarIce: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  cartKey: string;
  menuId: string;
  name: string;
  category: MenuCategory;
  imageUrl: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  size: SizeOption;
  sugarLevel: SugarLevel;
  iceLevel: IceLevel;
  notes: string;
  isDrink: boolean;
}

export interface PromoCode {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percent' | 'fixed' | 'free_delivery';
  discountValue: number;
  minSubtotal: number;
  maxDiscount: number;
  active: boolean;
  expiresAt: string;
  usageCount: number;
}

export interface OrderItem {
  menuId: string;
  name: string;
  category: MenuCategory;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  size: SizeOption;
  sugarLevel: SugarLevel;
  iceLevel: IceLevel;
  notes: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  at: string;
  note: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  whatsapp: string;
  orderType: OrderType;
  tableNumber: string;
  deliveryAddress: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  promoCode: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  orderStatus: OrderStatus;
  timeline: OrderTimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  favoriteIds: string[];
  role: 'customer';
  createdAt: string;
}

export interface PublicConfig {
  cafeName: string;
  slogan: string;
  description: string;
  address: string;
  city: string;
  hours: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagram: string;
  heroImageUrl: string;
  deliveryFee: number;
  freeDeliveryMinSubtotal: number;
  bankAccounts: Array<{
    bank: string;
    accountNumber: string;
    accountName: string;
  }>;
  ewallets: Array<{
    provider: string;
    number: string;
    accountName: string;
  }>;
  testimonials: Array<{
    id: string;
    name: string;
    role: string;
    quote: string;
    rating: number;
  }>;
}

export interface AdminDashboardData {
  kpis: {
    totalRevenue: number;
    todayRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalCustomers: number;
    averageOrderValue: number;
    lowStockCount: number;
  };
  bestsellers: Array<{
    menuId: string;
    name: string;
    category: MenuCategory;
    qtySold: number;
    revenue: number;
  }>;
  recentOrders: Order[];
  lowStockItems: MenuItem[];
}

export interface SalesReportBucket {
  label: string;
  orders: number;
  revenue: number;
  completedOrders: number;
}

export interface SalesReport {
  period: 'daily' | 'weekly' | 'monthly';
  totalRevenue: number;
  totalOrders: number;
  completedOrders: number;
  buckets: SalesReportBucket[];
}

export type AppView = 'home' | 'menu' | 'checkout' | 'payment' | 'track' | 'account' | 'admin';
