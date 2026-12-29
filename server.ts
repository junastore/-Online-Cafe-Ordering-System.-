import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  UPLOADS_DIR,
  constantTimeStringEquals,
  getPublicConfig,
  hashPassword,
  loadDb,
  saveDb,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/store.ts';
import {
  MENU_CATEGORIES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_SEQUENCE,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
  type PromoCode,
  type SizeOption,
  type SugarLevel,
  type IceLevel,
} from './src/types/cafe.ts';
import {
  aggregateSalesReport,
  calculateCartTotals,
  calculateUnitPrice,
  normalizeWhatsappNumber,
  sanitizeImageUrl,
  validateCheckoutInput,
} from './src/utils/pricing.ts';

dotenv.config();

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function extractSession(req: Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifySessionToken(token);
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session || session.role !== 'customer') {
    res.status(401).json({ error: 'Silakan masuk ke akun pelanggan terlebih dahulu.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ error: 'Akses khusus admin. Silakan masuk terlebih dahulu.' });
    return;
  }
  req.session = session;
  next();
}

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `KK-${datePart}-${rand}`;
}

function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG magic: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG magic: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // WEBP magic: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

const VALID_PAYMENT_METHODS: PaymentMethod[] = ['qris', 'bank_transfer', 'ewallet', 'cod'];
const VALID_ORDER_TYPES: OrderType[] = ['dine_in', 'take_away', 'delivery'];
const VALID_PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'verification_pending', 'paid', 'failed'];
const VALID_SIZES: SizeOption[] = ['Small', 'Medium', 'Large'];

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Serve validated uploaded images safely
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/i.test(rawName)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Gambar tidak ditemukan.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Public config
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json(getPublicConfig());
  });

  // Public active promos
  app.get('/api/promos/public', (_req: Request, res: Response) => {
    const db = loadDb();
    const now = Date.now();
    const active = db.promos.filter(
      (p) => p.active && (!p.expiresAt || Date.parse(p.expiresAt) >= now)
    );
    res.json({ promos: active });
  });

  // Validate promo code
  app.get('/api/promos/validate', (req: Request, res: Response) => {
    const db = loadDb();
    const code = String(req.query.code || '').trim().toUpperCase();
    const subtotal = Number(req.query.subtotal || 0);
    const orderTypeRaw = String(req.query.orderType || 'take_away');
    const orderType: OrderType = VALID_ORDER_TYPES.includes(orderTypeRaw as OrderType)
      ? (orderTypeRaw as OrderType)
      : 'take_away';

    if (!code) {
      res.status(400).json({ error: 'Masukkan kode promo terlebih dahulu.' });
      return;
    }
    const promo = db.promos.find((p) => p.code.toUpperCase() === code);
    if (!promo) {
      res.status(404).json({ error: 'Kode promo tidak ditemukan.' });
      return;
    }
    const calc = calculateCartTotals(
      [{ unitPrice: Math.max(0, subtotal), quantity: 1 }],
      promo,
      orderType
    );
    if (calc.promoError) {
      res.status(400).json({ error: calc.promoError });
      return;
    }
    res.json({ promo, discountAmount: calc.discountAmount, deliveryFee: calc.deliveryFee });
  });

  // Public menu list
  app.get('/api/menu', (req: Request, res: Response) => {
    const db = loadDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const includeUnavailable = req.query.includeUnavailable === 'true';

    let items = db.menu;
    if (!includeUnavailable) {
      // Still show out-of-stock items in catalog with "Habis" status per requirements!
      items = db.menu;
    }
    if (category && category !== 'Semua') {
      items = items.filter((item) => item.category === category);
    }
    if (q) {
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      );
    }
    res.json({ items });
  });

  // Create order (server calculates all prices & totals authoritatively!)
  app.post('/api/orders', (req: Request, res: Response) => {
    const db = loadDb();
    const session = extractSession(req);
    const body = req.body || {};

    const orderType: OrderType = VALID_ORDER_TYPES.includes(body.orderType)
      ? body.orderType
      : 'take_away';
    const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.includes(body.paymentMethod)
      ? body.paymentMethod
      : 'qris';

    const validation = validateCheckoutInput({
      customerName: String(body.customerName || ''),
      whatsapp: String(body.whatsapp || ''),
      orderType,
      tableNumber: String(body.tableNumber || ''),
      deliveryAddress: String(body.deliveryAddress || ''),
      paymentMethod,
      notes: String(body.notes || ''),
    });

    if (!validation.valid) {
      res.status(400).json({ error: 'Mohon lengkapi data pesanan dengan benar.', errors: validation.errors });
      return;
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Keranjang belanja masih kosong.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    for (const raw of rawItems) {
      const menuId = String(raw.menuId || '');
      const qty = Math.floor(Number(raw.quantity || 0));
      if (!menuId || qty < 1 || qty > 50) {
        res.status(400).json({ error: 'Item pesanan tidak valid.' });
        return;
      }
      const product = db.menu.find((m) => m.id === menuId);
      if (!product) {
        res.status(400).json({ error: 'Salah satu produk tidak ditemukan di menu.' });
        return;
      }
      if (!product.available || product.stock <= 0) {
        res.status(400).json({ error: `Maaf, "${product.name}" sedang habis.` });
        return;
      }
      if (qty > product.stock) {
        res.status(400).json({
          error: `Stok "${product.name}" tersisa ${product.stock} porsi.`,
        });
        return;
      }

      const size: SizeOption = VALID_SIZES.includes(raw.size) ? raw.size : 'Small';
      const unitPrice = calculateUnitPrice(product.price, size, product.allowSize);
      orderItems.push({
        menuId: product.id,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrl,
        unitPrice,
        quantity: qty,
        lineTotal: unitPrice * qty,
        size: product.allowSize ? size : 'Small',
        sugarLevel: (String(raw.sugarLevel || 'Normal (100%)').slice(0, 40) as SugarLevel),
        iceLevel: (String(raw.iceLevel || 'Normal Ice').slice(0, 40) as IceLevel),
        notes: String(raw.notes || '').trim().slice(0, 200),
      });
    }

    // Apply promo if provided and valid
    let matchedPromo: PromoCode | null = null;
    if (body.promoCode) {
      const code = String(body.promoCode).trim().toUpperCase();
      matchedPromo = db.promos.find((p) => p.code.toUpperCase() === code) || null;
    }

    const totals = calculateCartTotals(
      orderItems.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity })),
      matchedPromo,
      orderType
    );

    if (matchedPromo && totals.promoError) {
      res.status(400).json({ error: totals.promoError });
      return;
    }

    // Deduct stock atomically
    for (const item of orderItems) {
      const product = db.menu.find((m) => m.id === item.menuId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        if (product.stock === 0) {
          product.available = false;
        }
        product.updatedAt = new Date().toISOString();
      }
    }

    if (matchedPromo && totals.appliedPromoCode) {
      matchedPromo.usageCount += 1;
    }

    const nowIso = new Date().toISOString();
    const newOrder: Order = {
      id: `ord-${crypto.randomUUID()}`,
      orderNumber: generateOrderNumber(),
      userId: session?.role === 'customer' ? session.sub : null,
      customerName: String(body.customerName).trim().slice(0, 100),
      whatsapp: normalizeWhatsappNumber(String(body.whatsapp)),
      orderType,
      tableNumber: orderType === 'dine_in' ? String(body.tableNumber || '').trim().slice(0, 20) : '',
      deliveryAddress:
        orderType === 'delivery' ? String(body.deliveryAddress || '').trim().slice(0, 300) : '',
      notes: String(body.notes || '').trim().slice(0, 300),
      items: orderItems,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      deliveryFee: totals.deliveryFee,
      totalAmount: totals.totalAmount,
      promoCode: totals.appliedPromoCode,
      paymentMethod,
      paymentStatus: 'unpaid',
      paymentReference: '',
      orderStatus: 'waiting_confirmation',
      timeline: [
        {
          status: 'waiting_confirmation',
          at: nowIso,
          note:
            paymentMethod === 'cod'
              ? 'Pesanan dibuat (bayar tunai/COD). Menunggu konfirmasi kasir.'
              : 'Pesanan berhasil dibuat. Menunggu pembayaran & konfirmasi.',
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.orders.unshift(newOrder);
    saveDb(db);

    res.status(201).json({ order: newOrder });
  });

  // Public order tracking by orderNumber
  app.get('/api/orders/track/:orderNumber', (req: Request, res: Response) => {
    const db = loadDb();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      res.status(404).json({ error: `Nomor pesanan "${orderNumber}" tidak ditemukan.` });
      return;
    }
    res.json({ order });
  });

  // Customer confirms payment
  app.post('/api/orders/:orderNumber/confirm-payment', (req: Request, res: Response) => {
    const db = loadDb();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    const reference = String(req.body?.paymentReference || '').trim().slice(0, 80);
    if (order.paymentStatus === 'paid') {
      res.json({ order });
      return;
    }
    const nowIso = new Date().toISOString();
    order.paymentStatus = 'verification_pending';
    order.paymentReference = reference || `KONFIRMASI-${Date.now().toString().slice(-6)}`;
    order.updatedAt = nowIso;
    order.timeline.push({
      status: order.orderStatus,
      at: nowIso,
      note: `Pelanggan mengirim konfirmasi pembayaran (${order.paymentReference}).`,
    });
    saveDb(db);
    res.json({ order });
  });

  // Customer Auth: Register
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const db = loadDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const phone = String(req.body?.phone || '').trim();

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
      return;
    }

    const user = {
      id: `usr-${crypto.randomUUID()}`,
      name: name.slice(0, 100),
      email,
      phone: normalizeWhatsappNumber(phone),
      address: '',
      favoriteIds: [],
      role: 'customer' as const,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDb(db);

    const token = signSessionToken({ sub: user.id, role: 'customer', email: user.email });
    res.status(201).json({ token, user: toPublicUser(user) });
  });

  // Customer Auth: Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const db = loadDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }
    const token = signSessionToken({ sub: user.id, role: 'customer', email: user.email });
    res.json({ token, user: toPublicUser(user) });
  });

  // Customer Auth: Current profile
  app.get('/api/auth/me', requireCustomer, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // Customer Auth: Update profile
  app.patch('/api/auth/profile', requireCustomer, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    const name = String(req.body?.name ?? user.name).trim();
    const phone = String(req.body?.phone ?? user.phone).trim();
    const address = String(req.body?.address ?? user.address).trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Nama minimal 2 karakter.' });
      return;
    }
    user.name = name.slice(0, 100);
    user.phone = normalizeWhatsappNumber(phone);
    user.address = address.slice(0, 300);
    saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  // Customer Auth: Toggle favorite
  app.post('/api/auth/favorites/:menuId', requireCustomer, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    const menuId = String(req.params.menuId || '');
    if (!db.menu.some((m) => m.id === menuId)) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    const idx = user.favoriteIds.indexOf(menuId);
    if (idx === -1) {
      user.favoriteIds.push(menuId);
    } else {
      user.favoriteIds.splice(idx, 1);
    }
    saveDb(db);
    res.json({ favoriteIds: user.favoriteIds });
  });

  // Customer Auth: Order history
  app.get('/api/auth/orders', requireCustomer, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const orders = db.orders.filter((o) => o.userId === req.session!.sub);
    res.json({ orders });
  });

  // Admin status check (does not leak secrets)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const db = loadDb();
    const envPass = process.env['ADMIN_PASSWORD']?.trim();
    if (envPass) {
      res.json({ configured: true, mode: 'env' });
      return;
    }
    if (db.adminPasswordHash) {
      res.json({ configured: true, mode: 'db' });
      return;
    }
    res.json({ configured: false, mode: 'unclaimed' });
  });

  // One-time admin bootstrap claim (locks itself once claimed or when ADMIN_PASSWORD env is set)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const db = loadDb();
    if (process.env['ADMIN_PASSWORD']?.trim()) {
      res.status(403).json({
        error: 'Kata sandi admin dikelola lewat environment variable server.',
      });
      return;
    }
    if (db.adminPasswordHash) {
      res.status(403).json({
        error: 'Akun admin sudah diaktifkan sebelumnya. Silakan masuk.',
      });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Kata sandi admin minimal 8 karakter.' });
      return;
    }
    db.adminPasswordHash = hashPassword(password);
    saveDb(db);

    const token = signSessionToken({ sub: 'admin', role: 'admin' });
    res.status(201).json({ token });
  });

  // Admin Login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const db = loadDb();
    const password = String(req.body?.password || '');
    const envPass = process.env['ADMIN_PASSWORD']?.trim();

    if (envPass) {
      if (!constantTimeStringEquals(password, envPass)) {
        res.status(401).json({ error: 'Kata sandi admin tidak sesuai.' });
        return;
      }
      const token = signSessionToken({ sub: 'admin', role: 'admin' });
      res.json({ token });
      return;
    }

    if (!db.adminPasswordHash) {
      res.status(400).json({
        error: 'Kata sandi admin belum dibuat. Silakan lakukan aktivasi awal terlebih dahulu.',
      });
      return;
    }
    if (!verifyPassword(password, db.adminPasswordHash)) {
      res.status(401).json({ error: 'Kata sandi admin tidak sesuai.' });
      return;
    }
    const token = signSessionToken({ sub: 'admin', role: 'admin' });
    res.json({ token });
  });

  // Admin Dashboard KPIs
  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    const validOrders = db.orders.filter((o) => o.paymentStatus !== 'failed');
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayRevenue = validOrders
      .filter((o) => o.createdAt.slice(0, 10) === todayKey)
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = db.orders.filter((o) => o.orderStatus !== 'completed').length;
    const averageOrderValue =
      validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

    const productTotals = new Map<
      string,
      { menuId: string; name: string; category: MenuCategory; qtySold: number; revenue: number }
    >();
    for (const order of validOrders) {
      for (const item of order.items) {
        const entry = productTotals.get(item.menuId) || {
          menuId: item.menuId,
          name: item.name,
          category: item.category,
          qtySold: 0,
          revenue: 0,
        };
        entry.qtySold += item.quantity;
        entry.revenue += item.lineTotal;
        productTotals.set(item.menuId, entry);
      }
    }

    const bestsellers = Array.from(productTotals.values())
      .sort((a, b) => b.qtySold - a.qtySold)
      .slice(0, 6);
    const lowStockItems = db.menu.filter((m) => m.stock <= 5);

    res.json({
      kpis: {
        totalRevenue,
        todayRevenue,
        totalOrders: db.orders.length,
        pendingOrders,
        totalCustomers: db.users.length,
        averageOrderValue,
        lowStockCount: lowStockItems.length,
      },
      bestsellers,
      recentOrders: db.orders.slice(0, 8),
      lowStockItems,
    });
  });

  // Admin Sales Reports
  app.get('/api/admin/reports', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const raw = String(req.query.period || 'daily');
    const period: 'daily' | 'weekly' | 'monthly' =
      raw === 'weekly' || raw === 'monthly' ? raw : 'daily';
    res.json(aggregateSalesReport(db.orders, period));
  });

  // Admin Orders
  app.get('/api/admin/orders', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ orders: db.orders });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const nextStatus = req.body?.orderStatus as OrderStatus | undefined;
    const nextPaymentStatus = req.body?.paymentStatus as PaymentStatus | undefined;
    const note = String(req.body?.note || '').trim().slice(0, 200);

    if (nextStatus && ORDER_STATUS_SEQUENCE.includes(nextStatus)) {
      order.orderStatus = nextStatus;
      order.timeline.push({
        status: nextStatus,
        at: nowIso,
        note: note || `Status diperbarui oleh admin ke "${ORDER_STATUS_LABELS[nextStatus]}".`,
      });
    }
    if (nextPaymentStatus && VALID_PAYMENT_STATUSES.includes(nextPaymentStatus)) {
      order.paymentStatus = nextPaymentStatus;
      if (!nextStatus) {
        order.timeline.push({
          status: order.orderStatus,
          at: nowIso,
          note: note || `Status pembayaran diperbarui ke "${nextPaymentStatus}".`,
        });
      }
    }
    order.updatedAt = nowIso;
    saveDb(db);
    res.json({ order });
  });

  // Admin Image Upload (base64 validated with magic bytes, <= 2MB, path-confined)
  app.post('/api/admin/upload', requireAdmin, (req: Request, res: Response) => {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Format gambar harus PNG, JPG, atau WEBP.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Ukuran gambar maksimal 2 MB.' });
      return;
    }
    const detected = detectImageExtension(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Isi file bukan gambar PNG, JPG, atau WEBP yang valid.' });
      return;
    }
    const filename = `menu-${crypto.randomUUID()}${detected.ext}`;
    const dest = path.resolve(UPLOADS_DIR, filename);
    if (!dest.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Lokasi penyimpanan tidak valid.' });
      return;
    }
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(dest, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Admin Menu CRUD
  app.post('/api/admin/menu', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const category = body.category as MenuCategory;
    const description = String(body.description || '').trim();
    const price = Math.round(Number(body.price || 0));
    const stock = Math.max(0, Math.floor(Number(body.stock ?? 20)));
    const imageUrl = sanitizeImageUrl(String(body.imageUrl || ''));

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama produk minimal 2 karakter.' });
      return;
    }
    if (!MENU_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Kategori menu tidak valid.' });
      return;
    }
    if (price < 1000) {
      res.status(400).json({ error: 'Harga produk minimal Rp1.000.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const isDrink =
      body.isDrink !== undefined
        ? Boolean(body.isDrink)
        : ['Coffee', 'Non Coffee', 'Tea', 'Minuman Dingin'].includes(category);
    const item: MenuItem = {
      id: `m-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 100),
      category,
      description: description.slice(0, 350),
      price,
      imageUrl: imageUrl || '/src/assets/images/menu_espresso_latte_1798580457016.jpg',
      available: body.available !== undefined ? Boolean(body.available) : stock > 0,
      stock,
      isBestseller: Boolean(body.isBestseller),
      isDrink,
      allowSize: body.allowSize !== undefined ? Boolean(body.allowSize) : isDrink,
      allowSugarIce: body.allowSugarIce !== undefined ? Boolean(body.allowSugarIce) : isDrink,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.menu.unshift(item);
    saveDb(db);
    res.status(201).json({ item });
  });

  app.patch('/api/admin/menu/:id', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const item = db.menu.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    const body = req.body || {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2) {
        res.status(400).json({ error: 'Nama produk minimal 2 karakter.' });
        return;
      }
      item.name = name.slice(0, 100);
    }
    if (body.category !== undefined && MENU_CATEGORIES.includes(body.category)) {
      item.category = body.category;
    }
    if (body.description !== undefined) {
      item.description = String(body.description).trim().slice(0, 350);
    }
    if (body.price !== undefined) {
      const price = Math.round(Number(body.price));
      if (price < 1000) {
        res.status(400).json({ error: 'Harga minimal Rp1.000.' });
        return;
      }
      item.price = price;
    }
    if (body.stock !== undefined) {
      item.stock = Math.max(0, Math.floor(Number(body.stock)));
    }
    if (body.available !== undefined) {
      item.available = Boolean(body.available);
    }
    if (body.isBestseller !== undefined) {
      item.isBestseller = Boolean(body.isBestseller);
    }
    if (body.allowSize !== undefined) {
      item.allowSize = Boolean(body.allowSize);
    }
    if (body.allowSugarIce !== undefined) {
      item.allowSugarIce = Boolean(body.allowSugarIce);
    }
    if (body.imageUrl !== undefined) {
      const safe = sanitizeImageUrl(String(body.imageUrl));
      if (safe) item.imageUrl = safe;
    }
    item.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ item });
  });

  app.delete('/api/admin/menu/:id', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const idx = db.menu.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    db.menu.splice(idx, 1);
    saveDb(db);
    res.json({ ok: true });
  });

  // Admin Promos CRUD
  app.get('/api/admin/promos', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ promos: db.promos });
  });

  app.post('/api/admin/promos', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const body = req.body || {};
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) {
      res.status(400).json({ error: 'Kode promo minimal 3 huruf/angka.' });
      return;
    }
    if (db.promos.some((p) => p.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Kode promo ${code} sudah digunakan.` });
      return;
    }
    const discountType =
      body.discountType === 'fixed' || body.discountType === 'free_delivery'
        ? body.discountType
        : 'percent';
    const promo: PromoCode = {
      id: `promo-${crypto.randomUUID().slice(0, 8)}`,
      code,
      title: String(body.title || code).trim().slice(0, 100),
      description: String(body.description || '').trim().slice(0, 200),
      discountType,
      discountValue: Math.max(0, Math.round(Number(body.discountValue || 0))),
      minSubtotal: Math.max(0, Math.round(Number(body.minSubtotal || 0))),
      maxDiscount: Math.max(0, Math.round(Number(body.maxDiscount || 0))),
      active: body.active !== undefined ? Boolean(body.active) : true,
      expiresAt: body.expiresAt ? String(body.expiresAt) : '2029-12-31T23:59:59.000Z',
      usageCount: 0,
    };
    db.promos.unshift(promo);
    saveDb(db);
    res.status(201).json({ promo });
  });

  app.patch('/api/admin/promos/:id', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const promo = db.promos.find((p) => p.id === req.params.id);
    if (!promo) {
      res.status(404).json({ error: 'Promo tidak ditemukan.' });
      return;
    }
    const body = req.body || {};
    if (body.active !== undefined) promo.active = Boolean(body.active);
    if (body.title !== undefined) promo.title = String(body.title).trim().slice(0, 100);
    if (body.description !== undefined) promo.description = String(body.description).trim().slice(0, 200);
    if (body.discountValue !== undefined) promo.discountValue = Math.max(0, Math.round(Number(body.discountValue)));
    if (body.minSubtotal !== undefined) promo.minSubtotal = Math.max(0, Math.round(Number(body.minSubtotal)));
    if (body.maxDiscount !== undefined) promo.maxDiscount = Math.max(0, Math.round(Number(body.maxDiscount)));
    saveDb(db);
    res.json({ promo });
  });

  app.delete('/api/admin/promos/:id', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const idx = db.promos.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Promo tidak ditemukan.' });
      return;
    }
    db.promos.splice(idx, 1);
    saveDb(db);
    res.json({ ok: true });
  });

  // Admin Customers list (safe projection, no password hashes)
  app.get('/api/admin/customers', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    const customers = db.users.map((u) => {
      const userOrders = db.orders.filter((o) => o.userId === u.id);
      return {
        ...toPublicUser(u),
        orderCount: userOrders.length,
        totalSpent: userOrders.reduce((s, o) => s + o.totalAmount, 0),
      };
    });
    res.json({ customers });
  });

  // Mount Vite middleware in dev, static dist in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kala & Kopi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
