import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  MenuItem,
  Order,
  PromoCode,
  PublicConfig,
  UserProfile,
} from '../types/cafe.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface CafeDatabase {
  adminPasswordHash: string | null;
  menu: MenuItem[];
  promos: PromoCode[];
  users: StoredUser[];
  orders: Order[];
}

export const HERO_IMAGE = '/src/assets/images/hero_cafe_signature_1798580454365.jpg';
const IMG_COFFEE = '/src/assets/images/menu_espresso_latte_1798580457016.jpg';
const IMG_MATCHA = '/src/assets/images/menu_matcha_noncoffee_1798580456260.jpg';
const IMG_TEA = '/src/assets/images/menu_iced_tea_artisan_1798580456957.jpg';
const IMG_MAIN = '/src/assets/images/menu_main_ricebowl_1798580457057.jpg';
const IMG_PASTRY = '/src/assets/images/menu_pastry_dessert_1798580459161.jpg';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'cafe-db.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function constantTimeStringEquals(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export interface SessionPayload {
  sub: string;
  role: 'customer' | 'admin';
  email?: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  if (!constantTimeStringEquals(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    if (payload.role !== 'customer' && payload.role !== 'admin') return null;
    return payload;
  } catch {
    return null;
  }
}

export function getPublicConfig(): PublicConfig {
  const whatsapp = (process.env['CAFE_WHATSAPP'] || '6281288990011').replace(/\D/g, '');
  return {
    cafeName: 'Kala & Kopi',
    slogan: 'Seduhan tenang untuk hari yang hangat.',
    description:
      'Rumah sangrai kopi Nusantara, minuman botani pilihan, dan dapur hangat yang dirancang untuk menikmati momen tanpa tergesa.',
    address: 'Jl. Kemang Utara No. 28, Mampang Prapatan',
    city: 'Jakarta Selatan 12730',
    hours: 'Setiap hari · 07.30 – 22.00 WIB',
    phone: '+62 21 719 4480',
    whatsapp,
    email: 'halo@kaladankopi.id',
    instagram: '@kaladankopi.id',
    heroImageUrl: HERO_IMAGE,
    deliveryFee: 12000,
    freeDeliveryMinSubtotal: 100000,
    bankAccounts: [
      {
        bank: 'BCA',
        accountNumber: '7410 8821 0934',
        accountName: 'PT Kala Ruang Kopi',
      },
      {
        bank: 'Bank Mandiri',
        accountNumber: '1240 0098 7612 3',
        accountName: 'PT Kala Ruang Kopi',
      },
    ],
    ewallets: [
      {
        provider: 'GoPay / OVO / Dana / ShopeePay',
        number: '0812-8899-0011',
        accountName: 'Kala & Kopi Kemang',
      },
    ],
    testimonials: [
      {
        id: 't1',
        name: 'Nadira Kusuma',
        role: 'Arsitek · Jakarta Selatan',
        quote:
          'Es Kopi Susu Kala dengan gula arennya punya karakter bold yang bersih. Pesan lewat web sebelum sampai kantor, 10 menit kemudian tinggal ambil tanpa antre.',
        rating: 5,
      },
      {
        id: 't2',
        name: 'Bima Prakoso',
        role: 'Product Designer · Kemang',
        quote:
          'Burnt Basque Cheesecake dan Ceremonial Matcha Oat-nya selalu konsisten. Status pelacakan pesanan di website bikin nyaman saat pesan delivery untuk tim.',
        rating: 5,
      },
      {
        id: 't3',
        name: 'Ayu Lestari',
        role: 'Penulis · Kebayoran Baru',
        quote:
          'Tempat paling tenang untuk menulis pagi. Menu Chicken Sambal Matah Bowl-nya porsinya pas, hangat, dan bumbu matahnya segar sekali.',
        rating: 5,
      },
    ],
  };
}

function daysAgoIso(daysAgo: number, hour: number, minute: number): string {
  const dt = new Date();
  dt.setUTCHours(hour, minute, 0, 0);
  dt.setUTCDate(dt.getUTCDate() - daysAgo);
  return dt.toISOString();
}

function buildSeedDatabase(): CafeDatabase {
  const now = new Date().toISOString();

  const menu: MenuItem[] = [
    // Coffee
    {
      id: 'm-kopi-susu-kala',
      name: 'Es Kopi Susu Kala',
      category: 'Coffee',
      description: 'Double espresso house blend dengan susu segar dingin dan gula aren organik racikan sendiri.',
      price: 28000,
      imageUrl: IMG_COFFEE,
      available: true,
      stock: 48,
      isBestseller: true,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-single-origin-v60',
      name: 'Single Origin V60 Gayo',
      category: 'Coffee',
      description: 'Seduhan manual biji Arabika Aceh Gayo proses washed dengan aroma jeruk manis dan cokelat hitam.',
      price: 34000,
      imageUrl: HERO_IMAGE,
      available: true,
      stock: 25,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-oat-caffe-latte',
      name: 'Creamy Oat Caffè Latte',
      category: 'Coffee',
      description: 'Espresso seimbang dipadukan susu oat barista yang lembut dan sedikit sentuhan karamel alami.',
      price: 36000,
      imageUrl: IMG_COFFEE,
      available: true,
      stock: 30,
      isBestseller: true,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    // Non Coffee
    {
      id: 'm-ceremonial-matcha',
      name: 'Ceremonial Matcha Oat',
      category: 'Non Coffee',
      description: 'Matcha grade seremonial dari Uji dikocok tangan dengan susu oat dingin yang creamy dan umami.',
      price: 38000,
      imageUrl: IMG_MATCHA,
      available: true,
      stock: 22,
      isBestseller: true,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-dark-cocoa',
      name: 'Valrhona Dark Cocoa',
      category: 'Non Coffee',
      description: 'Cokelat hitam 70% pekat diseduh hangat atau dingin bersama susu segar dan sejumput garam laut.',
      price: 35000,
      imageUrl: IMG_COFFEE,
      available: true,
      stock: 19,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    // Tea
    {
      id: 'm-lychee-yuzu-tea',
      name: 'Lychee Yuzu Sparkling Tea',
      category: 'Tea',
      description: 'Teh melati cold-brew berpadu sari yuzu segar, buah leci utuh, soda ringan, dan daun rosemary.',
      price: 32000,
      imageUrl: IMG_TEA,
      available: true,
      stock: 35,
      isBestseller: true,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-earl-grey-milk-tea',
      name: 'Earl Grey Lavender Tea',
      category: 'Tea',
      description: 'Seduhan daun teh Earl Grey bergamot dengan kelopak lavender kering dan madu hutan.',
      price: 30000,
      imageUrl: IMG_TEA,
      available: true,
      stock: 24,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    // Makanan Berat
    {
      id: 'm-chicken-sambal-matah',
      name: 'Chicken Sambal Matah Bowl',
      category: 'Makanan Berat',
      description: 'Nasi pulen hangat dengan ayam krispi renyah, sambal matah Bali segar, dan telur onsen lembut.',
      price: 48000,
      imageUrl: IMG_MAIN,
      available: true,
      stock: 18,
      isBestseller: true,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-truffle-beef-bowl',
      name: 'Truffle Beef Yakiniku Bowl',
      category: 'Makanan Berat',
      description: 'Irisan daging sapi panggang saus yakiniku minyak truffle, edamame, dan bawang goreng krispi.',
      price: 58000,
      imageUrl: IMG_MAIN,
      available: true,
      stock: 14,
      isBestseller: false,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    // Snack
    {
      id: 'm-butter-croissant',
      name: 'Artisan Butter Croissant',
      category: 'Snack',
      description: 'Croissant berlapis renyah dengan mentega Prancis panggang segar setiap pagi dari oven dapur kami.',
      price: 26000,
      imageUrl: IMG_PASTRY,
      available: true,
      stock: 16,
      isBestseller: false,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-truffle-fries',
      name: 'Truffle Parmesan Fries',
      category: 'Snack',
      description: 'Kentang goreng potongan tebal dengan taburan keju parmesan tua, peterseli, dan aioli bawang putih.',
      price: 32000,
      imageUrl: IMG_PASTRY,
      available: true,
      stock: 4, // Low stock example for admin dashboard
      isBestseller: false,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    // Dessert
    {
      id: 'm-basque-cheesecake',
      name: 'Burnt Basque Cheesecake',
      category: 'Dessert',
      description: 'Kue keju panggang karamel klasik bertekstur lembut lumer di tengah dengan aroma vanila asli.',
      price: 42000,
      imageUrl: IMG_PASTRY,
      available: true,
      stock: 11,
      isBestseller: true,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-tiramisu-kala',
      name: 'Classic Espresso Tiramisu',
      category: 'Dessert',
      description: 'Lapisan ladyfinger celup espresso segar berpadu krim mascarpone ringan dan taburan kakao murni.',
      price: 44000,
      imageUrl: IMG_PASTRY,
      available: false, // Sold out example
      stock: 0,
      isBestseller: false,
      isDrink: false,
      allowSize: false,
      allowSugarIce: false,
      createdAt: now,
      updatedAt: now,
    },
    // Minuman Dingin
    {
      id: 'm-citrus-cold-brew',
      name: 'Citrus Tonic Cold Brew',
      category: 'Minuman Dingin',
      description: 'Cold brew 16 jam dipadukan air tonik dingin, sirup jeruk Bali, dan irisan lemon kering.',
      price: 35000,
      imageUrl: IMG_TEA,
      available: true,
      stock: 20,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    // Menu Spesial
    {
      id: 'm-kala-morning-set',
      name: 'Kala Morning Set',
      category: 'Menu Spesial',
      description: 'Paket hemat pagi berisi 1 Es Kopi Susu Kala atau Latte plus 1 Artisan Butter Croissant hangat.',
      price: 48000,
      imageUrl: HERO_IMAGE,
      available: true,
      stock: 15,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'm-matcha-cheesecake-duo',
      name: 'Afternoon Calm Duo',
      category: 'Menu Spesial',
      description: 'Paduan favorit sore: Ceremonial Matcha Oat bersama sepotong Burnt Basque Cheesecake.',
      price: 72000,
      imageUrl: IMG_MATCHA,
      available: true,
      stock: 10,
      isBestseller: false,
      isDrink: true,
      allowSize: true,
      allowSugarIce: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const promos: PromoCode[] = [
    {
      id: 'promo-kala10',
      code: 'KALA10',
      title: 'Diskon 10% Semua Menu',
      description: 'Berlaku untuk minimal transaksi Rp50.000 (maks. potongan Rp20.000).',
      discountType: 'percent',
      discountValue: 10,
      minSubtotal: 50000,
      maxDiscount: 20000,
      active: true,
      expiresAt: '2029-12-31T23:59:59.000Z',
      usageCount: 14,
    },
    {
      id: 'promo-hemat20',
      code: 'HEMAT20',
      title: 'Potongan Rp20.000',
      description: 'Nikmati potongan langsung Rp20.000 untuk minimal transaksi Rp100.000.',
      discountType: 'fixed',
      discountValue: 20000,
      minSubtotal: 100000,
      maxDiscount: 20000,
      active: true,
      expiresAt: '2029-12-31T23:59:59.000Z',
      usageCount: 8,
    },
    {
      id: 'promo-ongkir',
      code: 'GRATISONGKIR',
      title: 'Gratis Ongkos Kirim',
      description: 'Bebas biaya pengantaran Delivery untuk minimal belanja Rp60.000.',
      discountType: 'free_delivery',
      discountValue: 12000,
      minSubtotal: 60000,
      maxDiscount: 12000,
      active: true,
      expiresAt: '2029-12-31T23:59:59.000Z',
      usageCount: 21,
    },
  ];

  const orders: Order[] = [
    {
      id: 'ord-seed-1',
      orderNumber: 'KK-DEMO-001',
      userId: null,
      customerName: 'Dimas Wijaya',
      whatsapp: '628123450011',
      orderType: 'dine_in',
      tableNumber: '07',
      deliveryAddress: '',
      notes: 'Sajikan bersamaan',
      items: [
        {
          menuId: 'm-kopi-susu-kala',
          name: 'Es Kopi Susu Kala',
          category: 'Coffee',
          imageUrl: IMG_COFFEE,
          unitPrice: 32000,
          quantity: 2,
          lineTotal: 64000,
          size: 'Medium',
          sugarLevel: 'Less Sugar (70%)',
          iceLevel: 'Less Ice',
          notes: '',
        },
        {
          menuId: 'm-basque-cheesecake',
          name: 'Burnt Basque Cheesecake',
          category: 'Dessert',
          imageUrl: IMG_PASTRY,
          unitPrice: 42000,
          quantity: 1,
          lineTotal: 42000,
          size: 'Small',
          sugarLevel: 'Normal (100%)',
          iceLevel: 'No Ice',
          notes: '',
        },
      ],
      subtotal: 106000,
      discountAmount: 10600,
      deliveryFee: 0,
      totalAmount: 95400,
      promoCode: 'KALA10',
      paymentMethod: 'qris',
      paymentStatus: 'paid',
      paymentReference: 'QRIS-2026-9910',
      orderStatus: 'preparing',
      timeline: [
        {
          status: 'waiting_confirmation',
          at: daysAgoIso(0, 3, 10),
          note: 'Pesanan berhasil dibuat oleh pelanggan.',
        },
        {
          status: 'accepted',
          at: daysAgoIso(0, 3, 12),
          note: 'Pembayaran QRIS terverifikasi dan pesanan diterima.',
        },
        {
          status: 'processing',
          at: daysAgoIso(0, 3, 15),
          note: 'Pesanan masuk antrean barista & dapur.',
        },
        {
          status: 'preparing',
          at: daysAgoIso(0, 3, 18),
          note: 'Minuman dan kue sedang disiapkan.',
        },
      ],
      createdAt: daysAgoIso(0, 3, 10),
      updatedAt: daysAgoIso(0, 3, 18),
    },
    {
      id: 'ord-seed-2',
      orderNumber: 'KK-DEMO-002',
      userId: null,
      customerName: 'Nadia Safira',
      whatsapp: '6281299001122',
      orderType: 'delivery',
      tableNumber: '',
      deliveryAddress: 'Jl. Bangka Raya No. 45, Jakarta Selatan',
      notes: 'Titip di resepsionis lobby',
      items: [
        {
          menuId: 'm-chicken-sambal-matah',
          name: 'Chicken Sambal Matah Bowl',
          category: 'Makanan Berat',
          imageUrl: IMG_MAIN,
          unitPrice: 48000,
          quantity: 2,
          lineTotal: 96000,
          size: 'Small',
          sugarLevel: 'Normal (100%)',
          iceLevel: 'No Ice',
          notes: 'Sambal dipisah',
        },
        {
          menuId: 'm-ceremonial-matcha',
          name: 'Ceremonial Matcha Oat',
          category: 'Non Coffee',
          imageUrl: IMG_MATCHA,
          unitPrice: 38000,
          quantity: 1,
          lineTotal: 38000,
          size: 'Small',
          sugarLevel: 'Less Sugar (70%)',
          iceLevel: 'Normal Ice',
          notes: '',
        },
      ],
      subtotal: 134000,
      discountAmount: 0,
      deliveryFee: 0,
      totalAmount: 134000,
      promoCode: null,
      paymentMethod: 'bank_transfer',
      paymentStatus: 'paid',
      paymentReference: 'BCA-882911',
      orderStatus: 'completed',
      timeline: [
        {
          status: 'waiting_confirmation',
          at: daysAgoIso(1, 5, 0),
          note: 'Pesanan berhasil dibuat.',
        },
        {
          status: 'completed',
          at: daysAgoIso(1, 5, 42),
          note: 'Pesanan telah diterima pelanggan.',
        },
      ],
      createdAt: daysAgoIso(1, 5, 0),
      updatedAt: daysAgoIso(1, 5, 42),
    },
    {
      id: 'ord-seed-3',
      orderNumber: 'KK-DEMO-003',
      userId: null,
      customerName: 'Fajar Nugroho',
      whatsapp: '6281311223344',
      orderType: 'take_away',
      tableNumber: '',
      deliveryAddress: '',
      notes: '',
      items: [
        {
          menuId: 'm-lychee-yuzu-tea',
          name: 'Lychee Yuzu Sparkling Tea',
          category: 'Tea',
          imageUrl: IMG_TEA,
          unitPrice: 36000,
          quantity: 2,
          lineTotal: 72000,
          size: 'Medium',
          sugarLevel: 'Half Sugar (50%)',
          iceLevel: 'Normal Ice',
          notes: '',
        },
        {
          menuId: 'm-butter-croissant',
          name: 'Artisan Butter Croissant',
          category: 'Snack',
          imageUrl: IMG_PASTRY,
          unitPrice: 26000,
          quantity: 2,
          lineTotal: 52000,
          size: 'Small',
          sugarLevel: 'Normal (100%)',
          iceLevel: 'No Ice',
          notes: 'Tolong dihangatkan',
        },
      ],
      subtotal: 124000,
      discountAmount: 20000,
      deliveryFee: 0,
      totalAmount: 104000,
      promoCode: 'HEMAT20',
      paymentMethod: 'ewallet',
      paymentStatus: 'paid',
      paymentReference: 'GOPAY-11028',
      orderStatus: 'completed',
      timeline: [
        {
          status: 'waiting_confirmation',
          at: daysAgoIso(2, 8, 15),
          note: 'Pesanan berhasil dibuat.',
        },
        {
          status: 'completed',
          at: daysAgoIso(2, 8, 35),
          note: 'Pesanan telah diambil.',
        },
      ],
      createdAt: daysAgoIso(2, 8, 15),
      updatedAt: daysAgoIso(2, 8, 35),
    },
    {
      id: 'ord-seed-4',
      orderNumber: 'KK-DEMO-004',
      userId: null,
      customerName: 'Clara Santoso',
      whatsapp: '6281566778899',
      orderType: 'dine_in',
      tableNumber: '03',
      deliveryAddress: '',
      notes: '',
      items: [
        {
          menuId: 'm-oat-caffe-latte',
          name: 'Creamy Oat Caffè Latte',
          category: 'Coffee',
          imageUrl: HERO_IMAGE,
          unitPrice: 36000,
          quantity: 1,
          lineTotal: 36000,
          size: 'Small',
          sugarLevel: 'No Sugar (0%)',
          iceLevel: 'Hot (Hangat)',
          notes: '',
        },
        {
          menuId: 'm-truffle-beef-bowl',
          name: 'Truffle Beef Yakiniku Bowl',
          category: 'Makanan Berat',
          imageUrl: IMG_MAIN,
          unitPrice: 58000,
          quantity: 1,
          lineTotal: 58000,
          size: 'Small',
          sugarLevel: 'Normal (100%)',
          iceLevel: 'No Ice',
          notes: '',
        },
      ],
      subtotal: 94000,
      discountAmount: 0,
      deliveryFee: 0,
      totalAmount: 94000,
      promoCode: null,
      paymentMethod: 'cod',
      paymentStatus: 'paid',
      paymentReference: 'KASIR-004',
      orderStatus: 'completed',
      timeline: [
        {
          status: 'waiting_confirmation',
          at: daysAgoIso(5, 4, 20),
          note: 'Pesanan berhasil dibuat.',
        },
        {
          status: 'completed',
          at: daysAgoIso(5, 4, 55),
          note: 'Pesanan selesai.',
        },
      ],
      createdAt: daysAgoIso(5, 4, 20),
      updatedAt: daysAgoIso(5, 4, 55),
    },
  ];

  return {
    adminPasswordHash: null,
    menu,
    promos,
    users: [],
    orders,
  };
}

let dbCache: CafeDatabase | null = null;

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function loadDb(): CafeDatabase {
  if (dbCache) return dbCache;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as CafeDatabase;
      if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.orders)) {
        dbCache = parsed;
        return dbCache;
      }
    } catch (error) {
      console.error('Failed to read cafe-db.json, re-seeding:', error);
    }
  }
  dbCache = buildSeedDatabase();
  saveDb(dbCache);
  return dbCache;
}

export function saveDb(db: CafeDatabase): void {
  ensureDirs();
  dbCache = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function toPublicUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    favoriteIds: user.favoriteIds,
    role: 'customer',
    createdAt: user.createdAt,
  };
}
