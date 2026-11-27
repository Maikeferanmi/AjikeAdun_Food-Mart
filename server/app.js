const path = require('node:path');
const fs = require('node:fs/promises');
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const {
  getOrders,
  getProducts,
  getAnnouncements,
  getAnnouncement,
  openDatabase
} = require('./database');
const {
  clearSessionCookie,
  createSession,
  digestToken,
  hashPassword,
  readSession,
  safeTokenEqual,
  setSessionCookie,
  verifyPassword
} = require('./security');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
const ORDER_STATUSES = new Set(['Awaiting payment confirmation', 'Processing', 'In Transit', 'Delivered']);
const DELIVERY_STATUSES = new Set(['Processing', 'In Transit', 'Delivered']);
const RECEIPT_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const DUMMY_HASH = hashPassword('not-a-real-ajike-admin-password');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} is invalid.`);
  }
  return value.trim();
}

function getWhatsAppRecipient(phone) {
  if (typeof phone !== 'string') return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('00')) {
    digits = digits.slice(2);
  } else if (!trimmed.startsWith('+')) {
    if (digits.startsWith('0')) digits = `234${digits.slice(1)}`;
    else if (digits.length === 10) digits = `234${digits}`;
  }
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

function buildProduct(input, existing) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Product details are required.');
  }
  const name = requireText(input.name, 'Product name', 120);
  const category = requireText(input.category, 'Product category', 80);
  const description = requireText(input.description, 'Product description', 2000);
  const inputVariants = Array.isArray(input.variants)
    ? input.variants
    : input.unit ? [{ unit: input.unit, price: input.price }] : [];
  if (inputVariants.length < 1 || inputVariants.length > 20) {
    throw new HttpError(400, 'Provide between 1 and 20 product sizes.');
  }

  const variants = inputVariants.map(variant => {
    const unit = requireText(variant && variant.unit, 'Product size', 80);
    const price = Number(variant && variant.price);
    if (!Number.isSafeInteger(price) || price < 1 || price > 100000000) {
      throw new HttpError(400, 'Each product size must have a valid price.');
    }
    return { unit, price };
  });
  if (new Set(variants.map(variant => variant.unit.toLowerCase())).size !== variants.length) {
    throw new HttpError(400, 'Product sizes must have unique names.');
  }

  const stock = Number(input.stock);
  if (!Number.isSafeInteger(stock) || stock < 0 || stock > 1000000) {
    throw new HttpError(400, 'Product stock is invalid.');
  }

  const image = input.image || (existing && existing.image) || DEFAULT_IMAGE;
  if (typeof image !== 'string' || image.length > 2500000) {
    throw new HttpError(400, 'Product image is invalid or too large.');
  }
  if (!image.startsWith('data:image/jpeg;base64,')) {
    let imageUrl;
    try {
      imageUrl = new URL(image);
    } catch {
      throw new HttpError(400, 'Product image must be an HTTPS URL or a processed JPEG image.');
    }
    if (imageUrl.protocol !== 'https:') {
      throw new HttpError(400, 'Product image must use HTTPS.');
    }
  }

  const firstVariant = variants[0];
  return {
    ...(existing || {}),
    name,
    category,
    variants,
    price: firstVariant.price,
    originalPrice: firstVariant.price,
    unit: firstVariant.unit,
    stock,
    description,
    image,
    rating: existing ? existing.rating : 0,
    reviewsCount: existing ? existing.reviewsCount : 0,
    featured: existing ? existing.featured : false,
    origin: existing
      ? existing.origin || ''
      : typeof input.origin === 'string' ? input.origin.trim().slice(0, 120) : ''
  };
}

function buildAnnouncement(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Announcement details are required.');
  }
  const heading = requireText(input.heading, 'Announcement heading', 100);
  const description = requireText(input.description, 'Announcement description', 500);
  const buttonText = requireText(input.buttonText, 'Announcement button text', 40);
  const destination = requireText(input.destination, 'Announcement destination', 2048);
  if (typeof input.active !== 'boolean' || typeof input.featured !== 'boolean') {
    throw new HttpError(400, 'Announcement visibility settings are invalid.');
  }
  if (input.featured && !input.active) {
    throw new HttpError(400, 'Only an active announcement can be featured.');
  }

  const image = requireText(input.image, 'Announcement image', 2500000);
  if (image.startsWith('data:image/jpeg;base64,')) {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      throw new HttpError(400, 'Announcement image must be a processed JPEG image.');
    }
  } else {
    let imageUrl;
    try {
      imageUrl = new URL(image);
    } catch {
      throw new HttpError(400, 'Announcement image must be an HTTPS URL or a processed JPEG image.');
    }
    if (imageUrl.protocol !== 'https:' || imageUrl.username || imageUrl.password) {
      throw new HttpError(400, 'Announcement image must use HTTPS.');
    }
  }

  if (destination.startsWith('/')) {
    if (destination.startsWith('//') || destination.includes('\\')) {
      throw new HttpError(400, 'Announcement destination is invalid.');
    }
  } else {
    let destinationUrl;
    try {
      destinationUrl = new URL(destination);
    } catch {
      throw new HttpError(400, 'Announcement destination must be a site path or HTTPS URL.');
    }
    if (destinationUrl.protocol !== 'https:' ||
        destinationUrl.username || destinationUrl.password) {
      throw new HttpError(400, 'Announcement destination must use HTTPS.');
    }
  }

  return { heading, description, image, buttonText, destination,
    active: input.active, featured: input.featured };
}

function buildLegacyOrder(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A saved order is invalid.');
  }
  const id = requireText(input.id, 'Order ID', 80);
  if (!/^[\w-]+$/.test(id)) throw new HttpError(400, 'A saved order ID is invalid.');
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50) {
    throw new HttpError(400, 'A saved order must contain between 1 and 50 items.');
  }
  const items = input.items.map(item => {
    const quantity = Number(item && item.quantity);
    const price = Number(item && item.price);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99 ||
        !Number.isSafeInteger(price) || price < 0 || price > 100000000) {
      throw new HttpError(400, 'A saved order item is invalid.');
    }
    return {
      name: requireText(item.name, 'Saved product name', 120),
      productId: typeof item.productId === 'string' ? item.productId.slice(0, 80) : '',
      unit: typeof item.unit === 'string' ? item.unit.slice(0, 80) : '',
      quantity,
      price
    };
  });
  const subtotal = Number(input.subtotal);
  const discount = Number(input.discount);
  const total = Number(input.total);
  if (![subtotal, discount, total].every(Number.isSafeInteger) ||
      subtotal < 0 || discount < 0 || total < 0 || discount > subtotal) {
    throw new HttpError(400, 'A saved order total is invalid.');
  }
  const status = ORDER_STATUSES.has(input.status) ? input.status : 'Processing';
  const fulfillmentMethod = input.fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery';
  return {
    id,
    date: typeof input.date === 'string' ? input.date.slice(0, 80) : new Date().toISOString(),
    customer: requireText(input.customer, 'Saved customer name', 120),
    email: typeof input.email === 'string' ? input.email.slice(0, 254) : '',
    phone: requireText(input.phone, 'Saved phone number', 40),
    fulfillmentMethod,
    address: fulfillmentMethod === 'pickup'
      ? ''
      : requireText(input.address, 'Saved delivery address', 500),
    items,
    subtotal,
    discount,
    total,
    status,
    paymentMethod: typeof input.paymentMethod === 'string' ? input.paymentMethod.slice(0, 100) : '',
    riderName: typeof input.riderName === 'string' ? input.riderName.slice(0, 160) : ''
  };
}

function getProduct(db, id) {
  const row = db.prepare('SELECT data FROM products WHERE id = ?').get(id);
  return row ? JSON.parse(row.data) : null;
}

function getVariant(product, unit) {
  const variants = Array.isArray(product.variants) && product.variants.length
    ? product.variants
    : [{ unit: product.unit, price: Number(product.price) }];
  return variants.find(variant => variant.unit === unit);
}

function createOrder(db, input, receipt) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Order details are required.');
  }
  const customer = requireText(input.customer, 'Customer name', 120);
  const phone = requireText(input.phone, 'Phone number', 40);
  const fulfillmentMethod = input.fulfillmentMethod === undefined ? 'delivery' : input.fulfillmentMethod;
  if (!['delivery', 'pickup'].includes(fulfillmentMethod)) {
    throw new HttpError(400, 'Choose delivery or store pickup.');
  }
  const address = fulfillmentMethod === 'delivery'
    ? requireText(input.address, 'Delivery address', 500)
    : '';
  const senderAccountName = requireText(
    input.senderAccountName,
    'Name on the sending bank account',
    120
  );
  const email = typeof input.email === 'string' ? input.email.trim().slice(0, 254) : '';
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50) {
    throw new HttpError(400, 'Your basket is empty or contains too many items.');
  }

  let subtotal = 0;
  const requestedStock = new Map();
  const items = input.items.map(item => {
    const productId = item && (item.productId || item.id);
    const product = typeof productId === 'string' ? getProduct(db, productId) : null;
    if (!product) throw new HttpError(400, 'A selected product is no longer available.');
    const unit = requireText(item.unit, 'Selected product size', 80);
    const variant = getVariant(product, unit);
    const quantity = Number(item.quantity);
    if (!variant || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new HttpError(400, 'A selected product size or quantity is invalid.');
    }
    const productQuantity = (requestedStock.get(product.id) || 0) + quantity;
    const availableStock = Number.isSafeInteger(product.stock) ? product.stock : 0;
    if (productQuantity > availableStock) {
      throw new HttpError(409, availableStock === 0
        ? `${product.name} is sold out.`
        : `Only ${availableStock} of ${product.name} are currently available.`);
    }
    requestedStock.set(product.id, productQuantity);
    const lineTotal = variant.price * quantity;
    if (!Number.isSafeInteger(lineTotal) || subtotal + lineTotal > 1000000000) {
      throw new HttpError(400, 'Order total is invalid.');
    }
    subtotal += lineTotal;
    return {
      id: product.id,
      productId: product.id,
      name: product.name,
      unit: variant.unit,
      quantity,
      price: variant.price
    };
  });

  let discount = 0;
  const couponCode = typeof input.couponCode === 'string' ? input.couponCode.trim().toUpperCase() : '';
  if (couponCode) {
    if (couponCode !== 'MAIKE') throw new HttpError(400, 'The promotion code is not valid.');
    discount = Math.round(subtotal * 0.1);
  }
  const whatsappOptIn = input.whatsappOptIn === true;
  if (whatsappOptIn && !getWhatsAppRecipient(phone)) {
    throw new HttpError(400, 'Enter a valid phone number to receive WhatsApp updates.');
  }

  const { randomBytes } = require('node:crypto');
  const id = `ORD-${randomBytes(4).toString('hex').toUpperCase()}`;
  const trackingToken = randomBytes(32).toString('base64url');
  const order = {
    id,
    date: new Date().toISOString(),
    customer,
    email,
    phone,
    fulfillmentMethod,
    address,
    senderAccountName,
    items,
    subtotal,
    discount,
    total: subtotal - discount,
    status: 'Awaiting payment confirmation',
    paymentMethod: 'Bank transfer',
    paymentStatus: 'Pending review',
    whatsappOptIn,
    receiptFile: receipt.fileName,
    receiptMimeType: receipt.mimeType,
    customerWhatsappNotification: whatsappOptIn ? 'not_configured' : 'not_opted_in',
    riderName: fulfillmentMethod === 'delivery' ? 'Assigning dedicated dispatch rider...' : ''
  };
  db.prepare('INSERT INTO orders (id, data, created_at, tracking_token_hash) VALUES (?, ?, ?, ?)')
    .run(id, JSON.stringify(order), order.date, digestToken(trackingToken));
  const { receiptFile, receiptMimeType, ...customerOrder } = order;
  return { ...customerOrder, trackingToken };
}

function getPaymentDetails(db) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('bank_transfer_details');
  return row ? JSON.parse(row.value) : { bankName: '', accountName: '', accountNumber: '' };
}

function validReceiptSignature(file) {
  if (file.mimetype === 'image/jpeg') {
    return file.buffer.length >= 3 &&
      file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff;
  }
  if (file.mimetype === 'image/png') {
    return file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return false;
}

function whatsappConfiguration(env) {
  const { WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID } = env;
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) return null;
  return {
    token: WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: WHATSAPP_PHONE_NUMBER_ID,
    apiVersion: env.WHATSAPP_API_VERSION || 'v23.0'
  };
}

async function notifyCustomerOnWhatsApp(order, update, env) {
  if (!order.whatsappOptIn) return 'not_opted_in';
  const config = whatsappConfiguration(env);
  const templateName = env.WHATSAPP_CUSTOMER_TEMPLATE_NAME;
  const recipient = getWhatsAppRecipient(order.phone);
  if (!config || !templateName) return 'not_configured';
  if (!recipient) return 'invalid_phone';

  const response = await fetch(
    `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: {
            code: env.WHATSAPP_CUSTOMER_TEMPLATE_LANGUAGE ||
              env.WHATSAPP_TEMPLATE_LANGUAGE || 'en_US'
          },
          components: [{
            type: 'body',
            parameters: [
              { type: 'text', text: order.customer.slice(0, 120) },
              { type: 'text', text: order.id },
              { type: 'text', text: update.slice(0, 300) },
              { type: 'text', text: `NGN ${order.total}` }
            ]
          }]
        }
      }),
      signal: AbortSignal.timeout(15000)
    }
  );
  if (!response.ok) throw new Error('WhatsApp customer notification failed.');
  return 'sent';
}

function deductOrderStock(db, order) {
  const requiredByProduct = new Map();
  for (const item of order.items) {
    requiredByProduct.set(item.productId, (requiredByProduct.get(item.productId) || 0) + item.quantity);
  }

  const updates = [];
  for (const [productId, quantity] of requiredByProduct) {
    const product = getProduct(db, productId);
    if (!product) throw new HttpError(409, 'An ordered product is no longer available.');
    const availableStock = Number.isSafeInteger(product.stock) ? product.stock : 0;
    if (availableStock < quantity) {
      throw new HttpError(409, availableStock === 0
        ? `${product.name} is sold out; payment cannot be confirmed.`
        : `Only ${availableStock} of ${product.name} remain; payment cannot be confirmed.`);
    }
    updates.push({ ...product, stock: availableStock - quantity });
  }

  const updateProduct = db.prepare('UPDATE products SET data = ? WHERE id = ?');
  for (const product of updates) {
    updateProduct.run(JSON.stringify(product), product.id);
  }
}

function createApp(options = {}) {
  const initialProducts = options.initialProducts || require('../js/data/catalog').initialProducts;
  const db = options.db || openDatabase(
    options.databasePath || process.env.AJIKE_DATABASE || path.join(ROOT, 'data', 'ajike.sqlite'),
    initialProducts
  );
  const isProduction = (options.nodeEnv || process.env.NODE_ENV) === 'production';
  const configuredOrigin = options.appOrigin || process.env.APP_ORIGIN ||
    process.env.RENDER_EXTERNAL_URL || null;
  if (isProduction && !configuredOrigin) {
    throw new Error('APP_ORIGIN must be set to the public HTTPS origin in production.');
  }
  if (isProduction) {
    let publicOrigin;
    try {
      publicOrigin = new URL(configuredOrigin);
    } catch {
      throw new Error('APP_ORIGIN must be a valid HTTPS origin in production.');
    }
    if (publicOrigin.protocol !== 'https:' || publicOrigin.origin !== configuredOrigin) {
      throw new Error('APP_ORIGIN must be the exact public HTTPS origin in production.');
    }
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === '1');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.tailwindcss.com', 'https://unpkg.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'https:', 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"]
      }
    }
  }));
  app.use(express.json({ limit: '3mb' }));

  const requestOriginIsValid = (req) => {
    const origin = req.get('origin');
    const expectedOrigin = configuredOrigin || `${req.protocol}://${req.get('host')}`;
    return Boolean(origin && origin === expectedOrigin);
  };
  const requireSameOrigin = (req, res, next) => {
    if (!requestOriginIsValid(req)) {
      return res.status(403).json({ error: 'Request origin is not allowed.' });
    }
    return next();
  };
  const requireAdmin = (req, res, next) => {
    const session = readSession(req, db);
    if (!session || session.user.role !== 'admin') {
      return res.status(401).json({ error: 'Administrator authentication is required.' });
    }
    req.adminSession = session;
    return next();
  };
  const requireAdminCsrf = (req, res, next) => {
    if (!requestOriginIsValid(req) ||
        !safeTokenEqual(req.adminSession.csrfToken, req.get('x-csrf-token'))) {
      return res.status(403).json({ error: 'The security token is missing or invalid.' });
    }
    return next();
  };

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Too many sign-in attempts. Please try again later.' }
  });
  const orderLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many order attempts. Please try again later.' }
  });
  const receiptUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, fieldSize: 64 * 1024 },
    fileFilter: (req, file, callback) => {
      if (!RECEIPT_MIME_TYPES.has(file.mimetype)) {
        return callback(new HttpError(400, 'Upload a JPEG or PNG payment receipt.'));
      }
      return callback(null, true);
    }
  });
  const receiptDirectory = options.receiptDirectory ||
    process.env.AJIKE_RECEIPTS || path.join(ROOT, 'data', 'receipts');

  app.get('/admin/login', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const session = readSession(req, db);
    if (session && session.user.role === 'admin') return res.redirect('/admin');
    return res.sendFile(path.join(ROOT, 'admin-login.html'));
  });

  const serveAdminPage = (req, res) => {
    res.set('Cache-Control', 'no-store');
    const session = readSession(req, db);
    if (!session || session.user.role !== 'admin') return res.redirect('/admin/login');
    return res.sendFile(path.join(ROOT, 'index.html'));
  };
  app.get('/admin', serveAdminPage);
  app.get(/^\/admin\/.+$/, serveAdminPage);

  app.post('/api/admin/login', loginLimiter, requireSameOrigin, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const admin = email.length <= 254
      ? db.prepare('SELECT id, email, password_hash, role FROM admins WHERE email = ?').get(email)
      : null;
    const storedHash = admin ? admin.password_hash : await DUMMY_HASH;
    const passwordMatches = password.length <= 128 &&
      await verifyPassword(password, storedHash);
    if (!admin || admin.role !== 'admin' || !passwordMatches) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const session = createSession(db, admin.id);
    setSessionCookie(res, session.token, isProduction);
    return res.json({
      user: { email: admin.email, role: admin.role },
      csrfToken: session.csrfToken
    });
  });

  app.get('/api/products', (req, res) => {
    return res.json(getProducts(db));
  });
  app.get('/api/announcements', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    return res.json(getAnnouncements(db, true));
  });
  app.get('/api/payment-details', (req, res) => {
    return res.json(getPaymentDetails(db));
  });

  app.post('/api/orders', orderLimiter, requireSameOrigin, receiptUpload.single('receipt'), async (req, res) => {
    const bankDetails = getPaymentDetails(db);
    if (!bankDetails.bankName || !bankDetails.accountName || !bankDetails.accountNumber) {
      throw new HttpError(503, 'Bank transfer details are not available yet. Please try again later.');
    }
    if (!req.file || !validReceiptSignature(req.file)) {
      throw new HttpError(400, 'Upload a valid JPEG or PNG payment receipt.');
    }

    let orderInput;
    try {
      orderInput = JSON.parse(req.body.order || '');
    } catch {
      throw new HttpError(400, 'Order details are invalid.');
    }
    const fileExtension = req.file.mimetype === 'image/png' ? '.png' : '.jpg';
    const receiptFile = `${require('node:crypto').randomBytes(24).toString('hex')}${fileExtension}`;
    const receiptPath = path.join(receiptDirectory, receiptFile);
    await fs.mkdir(receiptDirectory, { recursive: true });
    await fs.writeFile(receiptPath, req.file.buffer, { flag: 'wx' });
    try {
      const order = createOrder(db, orderInput, {
        fileName: receiptFile,
        mimeType: req.file.mimetype
      });
      const whatsappEnv = options.whatsappEnv || process.env;
      const customerNotificationStatus = await notifyCustomerOnWhatsApp(
        order,
        'We received your receipt. Payment confirmation is pending.',
        whatsappEnv
      ).catch(error => {
        console.error('WhatsApp order acknowledgement failed:', error.message);
        return 'failed';
      });
      const saved = db.prepare('SELECT data FROM orders WHERE id = ?').get(order.id);
      const updated = {
        ...JSON.parse(saved.data),
        customerWhatsappNotification: customerNotificationStatus
      };
      db.prepare('UPDATE orders SET data = ? WHERE id = ?').run(JSON.stringify(updated), order.id);
      return res.status(201).json({
        ...order,
        customerWhatsappNotification: customerNotificationStatus
      });
    } catch (error) {
      await fs.unlink(receiptPath).catch(() => {});
      throw error;
    }
  });
  app.get('/api/orders/:id/status', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const trackingToken = req.get('x-order-tracking-token');
    if (typeof trackingToken !== 'string' || !/^[\w-]{40,60}$/.test(trackingToken)) {
      return res.status(404).json({ error: 'Order tracking is not available.' });
    }
    const row = db.prepare(`
      SELECT data, tracking_token_hash FROM orders WHERE id = ?
    `).get(req.params.id);
    if (!row || !safeTokenEqual(row.tracking_token_hash || '', digestToken(trackingToken))) {
      return res.status(404).json({ error: 'Order tracking is not available.' });
    }
    const order = JSON.parse(row.data);
    return res.json({
      id: order.id,
      status: order.status,
      fulfillmentMethod: order.fulfillmentMethod || 'delivery',
      paymentStatus: order.paymentStatus || 'Confirmed',
      date: order.date,
      riderName: order.riderName
    });
  });

  const adminApi = express.Router();
  adminApi.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  adminApi.use(requireAdmin);
  adminApi.get('/session', (req, res) => {
    return res.json({ user: req.adminSession.user, csrfToken: req.adminSession.csrfToken });
  });
  adminApi.post('/logout', requireAdminCsrf, (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.adminSession.tokenHash);
    clearSessionCookie(res, isProduction);
    return res.status(204).end();
  });
  adminApi.get('/products', (req, res) => {
    return res.json(getProducts(db));
  });
  adminApi.post('/products', requireAdminCsrf, (req, res) => {
    const product = buildProduct(req.body);
    product.id = `PRD-${require('node:crypto').randomBytes(5).toString('hex').toUpperCase()}`;
    db.prepare('INSERT INTO products (id, data) VALUES (?, ?)')
      .run(product.id, JSON.stringify(product));
    return res.status(201).json(product);
  });
  adminApi.put('/products/:id', requireAdminCsrf, (req, res) => {
    const existing = getProduct(db, req.params.id);
    if (!existing) throw new HttpError(404, 'Product was not found.');
    const product = buildProduct(req.body, existing);
    product.id = existing.id;
    db.prepare('UPDATE products SET data = ? WHERE id = ?')
      .run(JSON.stringify(product), product.id);
    return res.json(product);
  });
  adminApi.delete('/products/:id', requireAdminCsrf, (req, res) => {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    if (!result.changes) throw new HttpError(404, 'Product was not found.');
    return res.status(204).end();
  });
  adminApi.get('/orders', (req, res) => {
    return res.json(getOrders(db));
  });
  adminApi.get('/payment-details', (req, res) => {
    return res.json(getPaymentDetails(db));
  });
  adminApi.put('/payment-details', requireAdminCsrf, (req, res) => {
    const bankName = requireText(req.body && req.body.bankName, 'Bank name', 100);
    const accountName = requireText(req.body && req.body.accountName, 'Account name', 120);
    const accountNumber = requireText(req.body && req.body.accountNumber, 'Account number', 20);
    if (!/^\d{6,20}$/.test(accountNumber)) {
      throw new HttpError(400, 'Account number must contain 6 to 20 digits.');
    }
    const details = { bankName, accountName, accountNumber };
    db.prepare(`
      INSERT INTO settings (key, value) VALUES ('bank_transfer_details', ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(JSON.stringify(details));
    return res.json(details);
  });
  adminApi.get('/orders/:id/receipt', async (req, res) => {
    const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(req.params.id);
    if (!row) throw new HttpError(404, 'Order was not found.');
    const order = JSON.parse(row.data);
    if (!order.receiptFile) throw new HttpError(404, 'This order has no payment receipt.');
    const receiptPath = path.join(receiptDirectory, path.basename(order.receiptFile));
    try {
      await fs.access(receiptPath);
    } catch {
      throw new HttpError(404, 'The payment receipt could not be found.');
    }
    res.set('Content-Disposition', `inline; filename="${path.basename(order.receiptFile)}"`);
    res.type(order.receiptMimeType || 'application/octet-stream');
    return res.sendFile(receiptPath);
  });
  adminApi.post('/orders/:id/customer-notification', requireAdminCsrf, async (req, res) => {
    const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(req.params.id);
    if (!row) throw new HttpError(404, 'Order was not found.');
    const order = JSON.parse(row.data);
    if (!order.whatsappOptIn) {
      throw new HttpError(409, 'The customer did not opt in to WhatsApp notifications.');
    }
    const isPickup = order.fulfillmentMethod === 'pickup';
    const update = order.status === 'In Transit'
      ? isPickup ? 'Your order is ready for pickup at the store.' : 'Your order is on its way.'
      : order.status === 'Delivered'
        ? isPickup ? 'Your order has been picked up. Thank you.' : 'Your order has been delivered.'
        : order.paymentStatus === 'Confirmed'
          ? 'Your payment is confirmed. Your order is being prepared.'
          : order.paymentStatus === 'Rejected'
            ? 'We could not verify your payment receipt. Please contact the store.'
            : 'We received your receipt. Payment confirmation is pending.';
    try {
      order.customerWhatsappNotification = await notifyCustomerOnWhatsApp(
        order, update, options.whatsappEnv || process.env
      );
    } catch (error) {
      console.error('WhatsApp customer notification retry failed:', error.message);
      order.customerWhatsappNotification = 'failed';
    }
    db.prepare('UPDATE orders SET data = ? WHERE id = ?').run(JSON.stringify(order), order.id);
    return res.json({ customerWhatsappNotification: order.customerWhatsappNotification });
  });
  adminApi.patch('/orders/:id/payment', requireAdminCsrf, async (req, res) => {
    const paymentStatus = req.body && req.body.paymentStatus;
    if (!['Confirmed', 'Rejected'].includes(paymentStatus)) {
      throw new HttpError(400, 'Payment decision is invalid.');
    }
    const reviewPayment = db.transaction(() => {
      const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(req.params.id);
      if (!row) throw new HttpError(404, 'Order was not found.');
      const existing = JSON.parse(row.data);
      if (existing.paymentStatus !== 'Pending review') {
        throw new HttpError(409, 'This payment has already been reviewed.');
      }
      if (paymentStatus === 'Confirmed') deductOrderStock(db, existing);
      const order = {
        ...existing,
        paymentStatus,
        ...(paymentStatus === 'Confirmed' ? { status: 'Processing' } : {})
      };
      db.prepare('UPDATE orders SET data = ? WHERE id = ?').run(JSON.stringify(order), req.params.id);
      return order;
    });
    const order = reviewPayment();
    if (order.whatsappOptIn) {
      const update = paymentStatus === 'Confirmed'
        ? 'Your payment is confirmed. Your order is being prepared.'
        : 'We could not verify your payment receipt. Please contact the store.';
      try {
        order.customerWhatsappNotification = await notifyCustomerOnWhatsApp(
          order, update, options.whatsappEnv || process.env
        );
      } catch (error) {
        console.error('WhatsApp payment decision notification failed:', error.message);
        order.customerWhatsappNotification = 'failed';
      }
    }
    db.prepare('UPDATE orders SET data = ? WHERE id = ?').run(JSON.stringify(order), req.params.id);
    return res.json(order);
  });
  adminApi.get('/announcements', (req, res) => {
    return res.json(getAnnouncements(db));
  });
  adminApi.post('/announcements', requireAdminCsrf, (req, res) => {
    const announcement = buildAnnouncement(req.body);
    const id = `ANN-${require('node:crypto').randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const insert = db.prepare(`
      INSERT INTO announcements (id, data, active, featured, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    db.transaction(() => {
      if (announcement.featured) {
        db.prepare('UPDATE announcements SET featured = 0').run();
      }
      insert.run(
        id,
        JSON.stringify({
          heading: announcement.heading,
          description: announcement.description,
          image: announcement.image,
          buttonText: announcement.buttonText,
          destination: announcement.destination
        }),
        announcement.active ? 1 : 0,
        announcement.featured ? 1 : 0,
        now,
        now
      );
    })();
    return res.status(201).json({ id, ...announcement });
  });
  adminApi.put('/announcements/:id', requireAdminCsrf, (req, res) => {
    if (!getAnnouncement(db, req.params.id)) {
      throw new HttpError(404, 'Announcement was not found.');
    }
    const announcement = buildAnnouncement(req.body);
    const now = new Date().toISOString();
    db.transaction(() => {
      if (announcement.featured) {
        db.prepare('UPDATE announcements SET featured = 0 WHERE id <> ?')
          .run(req.params.id);
      }
      db.prepare(`
        UPDATE announcements
        SET data = ?, active = ?, featured = ?, updated_at = ?
        WHERE id = ?
      `).run(
        JSON.stringify({
          heading: announcement.heading,
          description: announcement.description,
          image: announcement.image,
          buttonText: announcement.buttonText,
          destination: announcement.destination
        }),
        announcement.active ? 1 : 0,
        announcement.featured ? 1 : 0,
        now,
        req.params.id
      );
    })();
    return res.json({ id: req.params.id, ...announcement });
  });
  adminApi.delete('/announcements/:id', requireAdminCsrf, (req, res) => {
    const result = db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
    if (!result.changes) throw new HttpError(404, 'Announcement was not found.');
    return res.status(204).end();
  });
  adminApi.post('/import-legacy-data', requireAdminCsrf, (req, res) => {
    const legacyProducts = req.body && req.body.products;
    const legacyOrders = req.body && req.body.orders;
    if (!Array.isArray(legacyProducts) || !Array.isArray(legacyOrders) ||
        legacyProducts.length > 1000 || legacyOrders.length > 5000) {
      throw new HttpError(400, 'Saved browser data is invalid or too large to import.');
    }
    if (!legacyProducts.length && !legacyOrders.length) {
      throw new HttpError(400, 'There is no saved browser data to import.');
    }

    const products = legacyProducts.map(input => {
      const id = requireText(input && input.id, 'Saved product ID', 80);
      if (!/^[\w-]+$/.test(id)) throw new HttpError(400, 'A saved product ID is invalid.');
      const product = buildProduct(input, getProduct(db, id));
      product.id = id;
      return product;
    });
    const orders = legacyOrders.map(buildLegacyOrder);
    const insertProduct = db.prepare(`
      INSERT INTO products (id, data) VALUES (?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data
    `);
    const insertOrder = db.prepare(`
      INSERT OR IGNORE INTO orders (id, data, created_at, tracking_token_hash)
      VALUES (?, ?, ?, ?)
    `);
    const trackingTokens = [];
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const product of products) {
        insertProduct.run(product.id, JSON.stringify(product));
      }
      for (const order of orders) {
        const trackingToken = require('node:crypto').randomBytes(32).toString('base64url');
        const result = insertOrder.run(
          order.id,
          JSON.stringify(order),
          order.date,
          digestToken(trackingToken)
        );
        if (result.changes) trackingTokens.push({ id: order.id, token: trackingToken });
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }

    return res.json({
      productCount: products.length,
      orderCount: orders.length,
      trackingTokens
    });
  });
  adminApi.patch('/orders/:id', requireAdminCsrf, async (req, res) => {
    const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(req.params.id);
    if (!row) throw new HttpError(404, 'Order was not found.');
    const status = req.body && req.body.status;
    if (!DELIVERY_STATUSES.has(status)) throw new HttpError(400, 'Order status is invalid.');
    const existing = JSON.parse(row.data);
    if (existing.paymentStatus && existing.paymentStatus !== 'Confirmed') {
      throw new HttpError(409, 'Confirm the payment before updating delivery status.');
    }
    const order = { ...existing, status };
    if (existing.status !== status && order.whatsappOptIn &&
        ['In Transit', 'Delivered'].includes(status)) {
      const isPickup = order.fulfillmentMethod === 'pickup';
      const update = status === 'In Transit'
        ? isPickup ? 'Your order is ready for pickup at the store.' : 'Your order is on its way.'
        : isPickup ? 'Your order has been picked up. Thank you.' : 'Your order has been delivered.';
      try {
        order.customerWhatsappNotification = await notifyCustomerOnWhatsApp(
          order, update, options.whatsappEnv || process.env
        );
      } catch (error) {
        console.error('WhatsApp delivery notification failed:', error.message);
        order.customerWhatsappNotification = 'failed';
      }
    }
    db.prepare('UPDATE orders SET data = ? WHERE id = ?').run(JSON.stringify(order), req.params.id);
    return res.json(order);
  });
  app.use('/api/admin', adminApi);

  app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));
  app.get('/index.html', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));
  for (const directory of ['assets', 'css', 'js']) {
    app.use(`/${directory}`, express.static(path.join(ROOT, directory), { fallthrough: false }));
  }

  app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request is too large.' });
    }
    if (error instanceof multer.MulterError) {
      return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
        error: error.code === 'LIMIT_FILE_SIZE'
          ? 'Receipt image must be 5 MB or smaller.'
          : 'Receipt upload is invalid.'
      });
    }
    console.error(error);
    return res.status(500).json({ error: 'The request could not be completed.' });
  });

  return { app, db };
}

module.exports = { createApp };
