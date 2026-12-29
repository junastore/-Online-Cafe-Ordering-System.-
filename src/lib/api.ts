import type {
  AdminDashboardData,
  MenuItem,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  PromoCode,
  PublicConfig,
  SalesReport,
  SizeOption,
  UserProfile,
} from '../types/cafe';

// Keep auth tokens strictly in JS memory (never localStorage/sessionStorage).
let customerToken: string | null = null;
let adminToken: string | null = null;

export function setCustomerToken(token: string | null): void {
  customerToken = token;
}

export function getCustomerToken(): string | null {
  return customerToken;
}

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  authScope: 'none' | 'customer' | 'admin' = 'none'
): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = authScope === 'admin' ? adminToken : authScope === 'customer' ? customerToken : null;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Terjadi kesalahan. Silakan coba lagi.') as Error & {
      status?: number;
      errors?: Record<string, string>;
    };
    err.status = res.status;
    err.errors = data.errors;
    throw err;
  }
  return data as T;
}

export const api = {
  getConfig: () => request<PublicConfig>('/api/config'),

  getPublicPromos: () => request<{ promos: PromoCode[] }>('/api/promos/public'),

  validatePromo: (code: string, subtotal: number, orderType: OrderType) =>
    request<{ promo: PromoCode; discountAmount: number; deliveryFee: number }>(
      `/api/promos/validate?code=${encodeURIComponent(code)}&subtotal=${encodeURIComponent(String(subtotal))}&orderType=${encodeURIComponent(orderType)}`
    ),

  getMenu: (params?: { q?: string; category?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.category && params.category !== 'Semua') search.set('category', params.category);
    const qs = search.toString();
    return request<{ items: MenuItem[] }>(`/api/menu${qs ? `?${qs}` : ''}`);
  },

  createOrder: (payload: {
    customerName: string;
    whatsapp: string;
    orderType: OrderType;
    tableNumber: string;
    deliveryAddress: string;
    notes: string;
    paymentMethod: PaymentMethod;
    promoCode: string | null;
    items: Array<{
      menuId: string;
      quantity: number;
      size: SizeOption;
      sugarLevel: string;
      iceLevel: string;
      notes: string;
    }>;
  }) =>
    request<{ order: Order }>(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      customerToken ? 'customer' : 'none'
    ),

  trackOrder: (orderNumber: string) =>
    request<{ order: Order }>(`/api/orders/track/${encodeURIComponent(orderNumber)}`),

  confirmPayment: (orderNumber: string, paymentReference: string) =>
    request<{ order: Order }>(`/api/orders/${encodeURIComponent(orderNumber)}/confirm-payment`, {
      method: 'POST',
      body: JSON.stringify({ paymentReference }),
    }),

  // Customer Auth
  register: (payload: { name: string; email: string; phone: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<{ user: UserProfile }>('/api/auth/me', {}, 'customer'),

  updateProfile: (payload: { name: string; phone: string; address: string }) =>
    request<{ user: UserProfile }>(
      '/api/auth/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      'customer'
    ),

  toggleFavorite: (menuId: string) =>
    request<{ favoriteIds: string[] }>(
      `/api/auth/favorites/${encodeURIComponent(menuId)}`,
      { method: 'POST' },
      'customer'
    ),

  getMyOrders: () => request<{ orders: Order[] }>('/api/auth/orders', {}, 'customer'),

  // Admin Auth
  getAdminStatus: () => request<{ configured: boolean; mode: 'env' | 'db' | 'unclaimed' }>('/api/admin/status'),

  setupAdmin: (password: string) =>
    request<{ token: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  loginAdmin: (password: string) =>
    request<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  // Admin Operations
  getAdminDashboard: () => request<AdminDashboardData>('/api/admin/dashboard', {}, 'admin'),

  getAdminReports: (period: 'daily' | 'weekly' | 'monthly') =>
    request<SalesReport>(`/api/admin/reports?period=${encodeURIComponent(period)}`, {}, 'admin'),

  getAdminOrders: () => request<{ orders: Order[] }>('/api/admin/orders', {}, 'admin'),

  updateOrderStatus: (
    orderId: string,
    payload: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ) =>
    request<{ order: Order }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),

  uploadImage: (dataUrl: string) =>
    request<{ url: string }>(
      '/api/admin/upload',
      { method: 'POST', body: JSON.stringify({ dataUrl }) },
      'admin'
    ),

  createMenuItem: (payload: Partial<MenuItem>) =>
    request<{ item: MenuItem }>(
      '/api/admin/menu',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    ),

  updateMenuItem: (id: string, payload: Partial<MenuItem>) =>
    request<{ item: MenuItem }>(
      `/api/admin/menu/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),

  deleteMenuItem: (id: string) =>
    request<{ ok: boolean }>(
      `/api/admin/menu/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'admin'
    ),

  getAdminPromos: () => request<{ promos: PromoCode[] }>('/api/admin/promos', {}, 'admin'),

  createPromo: (payload: Partial<PromoCode>) =>
    request<{ promo: PromoCode }>(
      '/api/admin/promos',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    ),

  updatePromo: (id: string, payload: Partial<PromoCode>) =>
    request<{ promo: PromoCode }>(
      `/api/admin/promos/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),

  deletePromo: (id: string) =>
    request<{ ok: boolean }>(
      `/api/admin/promos/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'admin'
    ),

  getAdminCustomers: () =>
    request<{
      customers: Array<UserProfile & { orderCount: number; totalSpent: number }>;
    }>('/api/admin/customers', {}, 'admin'),
};
