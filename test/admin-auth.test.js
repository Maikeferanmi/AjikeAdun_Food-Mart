const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { createApp } = require('../server/app');
const { hashPassword } = require('../server/security');

const receiptDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'ajike-receipts-'));
const { app, db } = createApp({
  databasePath: ':memory:',
  receiptDirectory,
  whatsappEnv: {}
});
let server;
let origin;
let cookie;
let csrfToken;

before(async () => {
  const passwordHash = await hashPassword('Correct-Horse-Battery-42!');
  db.prepare(`
    INSERT INTO admins (email, password_hash, role, created_at)
    VALUES (?, ?, 'admin', ?)
  `).run('owner@example.com', passwordHash, new Date().toISOString());
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  db.close();
  fs.rmSync(receiptDirectory, { recursive: true, force: true });
});

function request(path, options = {}) {
  const isMultipart = typeof FormData !== 'undefined' && options.body instanceof FormData;
  return fetch(`${origin}${path}`, {
    redirect: 'manual',
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(options.body && !isMultipart ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {})
    }
  });
}

test('unauthenticated clients cannot access admin pages or APIs', async () => {
  const publicBankDetails = await request('/api/payment-details');
  assert.equal(publicBankDetails.status, 200);
  assert.deepEqual(await publicBankDetails.json(), {
    bankName: '',
    accountName: '',
    accountNumber: ''
  });

  const page = await request('/admin');
  assert.equal(page.status, 302);
  assert.equal(page.headers.get('location'), '/admin/login');
  const nestedPage = await request('/admin/orders');
  assert.equal(nestedPage.status, 302);
  assert.equal(nestedPage.headers.get('location'), '/admin/login');

  const products = await request('/api/admin/products');
  assert.equal(products.status, 401);
  const announcements = await request('/api/admin/announcements');
  assert.equal(announcements.status, 401);
  const bankDetails = await request('/api/admin/payment-details');
  assert.equal(bankDetails.status, 401);
});

test('login creates a role-checked session and rejects cross-site changes', async () => {
  const denied = await request('/api/admin/login', {
    method: 'POST',
    headers: { Origin: origin },
    body: JSON.stringify({ email: 'owner@example.com', password: 'wrong-password' })
  });
  assert.equal(denied.status, 401);

  const login = await request('/api/admin/login', {
    method: 'POST',
    headers: { Origin: origin },
    body: JSON.stringify({ email: 'owner@example.com', password: 'Correct-Horse-Battery-42!' })
  });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];

  const dashboardRefresh = await request('/admin');
  assert.equal(dashboardRefresh.status, 200);
  assert.match(dashboardRefresh.headers.get('content-type'), /text\/html/);
  const nestedDashboardRefresh = await request('/admin/orders');
  assert.equal(nestedDashboardRefresh.status, 200);

  const session = await request('/api/admin/session');
  assert.equal(session.status, 200);
  const sessionData = await session.json();
  assert.equal(sessionData.user.role, 'admin');
  csrfToken = sessionData.csrfToken;

  const csrfDenied = await request('/api/admin/products', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': 'invalid-token' },
    body: JSON.stringify({})
  });
  assert.equal(csrfDenied.status, 403);

  const crossOriginDenied = await request('/api/admin/products', {
    method: 'POST',
    headers: { Origin: 'https://attacker.example', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({})
  });
  assert.equal(crossOriginDenied.status, 403);
});

test('admin product and order operations persist behind authenticated endpoints', async () => {
  const bankDetailsResponse = await request('/api/admin/payment-details', {
    method: 'PUT',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({
      bankName: 'Test Bank',
      accountName: 'Ajike Adun',
      accountNumber: '1234567890'
    })
  });
  assert.equal(bankDetailsResponse.status, 200);
  const invalidBankDetails = await request('/api/admin/payment-details', {
    method: 'PUT',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({
      bankName: 'Test Bank',
      accountName: 'Ajike Adun',
      accountNumber: 'not-an-account'
    })
  });
  assert.equal(invalidBankDetails.status, 400);
  assert.deepEqual(await (await request('/api/payment-details')).json(), {
    bankName: 'Test Bank',
    accountName: 'Ajike Adun',
    accountNumber: '1234567890'
  });

  const initialProducts = await request('/api/admin/products');
  assert.equal(initialProducts.status, 200);
  const product = {
    name: 'Test Beans',
    category: 'Grains & Flours',
    variants: [{ unit: '1 kg', price: 2500 }],
    stock: 12,
    description: 'Test item',
    image: 'https://example.com/beans.jpg'
  };
  const created = await request('/api/admin/products', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(product)
  });
  assert.equal(created.status, 201);
  const createdProduct = await created.json();

  const orderForm = new FormData();
  orderForm.set('order', JSON.stringify({
    customer: 'Test Customer',
    phone: '08000000000',
    address: 'Test address',
    senderAccountName: 'Test Sender',
    whatsappOptIn: true,
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 2 }]
  }));
  orderForm.set('receipt', new Blob([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  ], { type: 'image/png' }), 'receipt.png');
  const invalidReceiptForm = new FormData();
  invalidReceiptForm.set('order', orderForm.get('order'));
  invalidReceiptForm.set('receipt', new Blob(['not a PNG'], { type: 'image/png' }), 'invalid.png');
  const missingSenderNameForm = new FormData();
  missingSenderNameForm.set('order', JSON.stringify({
    customer: 'Test Customer',
    phone: '08000000000',
    address: 'Test address',
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 2 }]
  }));
  missingSenderNameForm.set('receipt', orderForm.get('receipt'));
  const missingSenderName = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: missingSenderNameForm
  });
  assert.equal(missingSenderName.status, 400);

  const invalidReceipt = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: invalidReceiptForm
  });
  assert.equal(invalidReceipt.status, 400);

  const orderResponse = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: orderForm
  });
  assert.equal(orderResponse.status, 201);
  const order = await orderResponse.json();
  assert.equal(order.total, 5000);
  assert.equal(order.senderAccountName, 'Test Sender');
  assert.equal(order.paymentStatus, 'Pending review');
  assert.equal(order.status, 'Awaiting payment confirmation');
  assert.equal(Object.hasOwn(order, 'whatsappNotification'), false);
  assert.equal(order.customerWhatsappNotification, 'not_configured');
  assert.match(order.trackingToken, /^[\w-]{40,60}$/);
  const removedReceiptNotification = await request(
    `/api/admin/orders/${order.id}/whatsapp-notification`,
    {
      method: 'POST',
      headers: { Origin: origin, 'X-CSRF-Token': csrfToken }
    }
  );
  assert.equal(removedReceiptNotification.status, 404);
  const adminOrders = await (await request('/api/admin/orders')).json();
  assert.equal(adminOrders.find(item => item.id === order.id).senderAccountName, 'Test Sender');
  assert.equal((await (await request('/api/admin/products')).json())
    .find(item => item.id === createdProduct.id).stock, 12);

  const pickupOrderForm = new FormData();
  pickupOrderForm.set('order', JSON.stringify({
    customer: 'Pickup Customer',
    phone: '08022222222',
    fulfillmentMethod: 'pickup',
    senderAccountName: 'Pickup Sender',
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 1 }]
  }));
  pickupOrderForm.set('receipt', orderForm.get('receipt'));
  const pickupOrderResponse = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: pickupOrderForm
  });
  assert.equal(pickupOrderResponse.status, 201);
  const pickupOrder = await pickupOrderResponse.json();
  assert.equal(pickupOrder.fulfillmentMethod, 'pickup');
  assert.equal(pickupOrder.address, '');
  assert.equal((await (await request('/api/admin/orders')).json())
    .find(item => item.id === pickupOrder.id).fulfillmentMethod, 'pickup');

  const missingDeliveryAddressForm = new FormData();
  missingDeliveryAddressForm.set('order', JSON.stringify({
    customer: 'Delivery Customer',
    phone: '08033333333',
    fulfillmentMethod: 'delivery',
    senderAccountName: 'Delivery Sender',
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 1 }]
  }));
  missingDeliveryAddressForm.set('receipt', orderForm.get('receipt'));
  const missingDeliveryAddress = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: missingDeliveryAddressForm
  });
  assert.equal(missingDeliveryAddress.status, 400);

  const oversellOrderForm = new FormData();
  oversellOrderForm.set('order', JSON.stringify({
    customer: 'Second Customer',
    phone: '08011111111',
    address: 'Another address',
    senderAccountName: 'Second Sender',
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 11 }]
  }));
  oversellOrderForm.set('receipt', new Blob([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  ], { type: 'image/png' }), 'receipt.png');
  const oversellResponse = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: oversellOrderForm
  });
  assert.equal(oversellResponse.status, 201);
  const oversellOrder = await oversellResponse.json();

  const privateReceipt = await fetch(`${origin}/api/admin/orders/${order.id}/receipt`);
  assert.equal(privateReceipt.status, 401);
  const receipt = await request(`/api/admin/orders/${order.id}/receipt`);
  assert.equal(receipt.status, 200);
  assert.equal(receipt.headers.get('content-type'), 'image/png');
  const customerNotificationRetry = await request(
    `/api/admin/orders/${order.id}/customer-notification`,
    {
      method: 'POST',
      headers: { Origin: origin, 'X-CSRF-Token': csrfToken }
    }
  );
  assert.equal(customerNotificationRetry.status, 200);
  assert.equal((await customerNotificationRetry.json()).customerWhatsappNotification, 'not_configured');

  const anonymousTracking = await request(`/api/orders/${order.id}/status`);
  assert.equal(anonymousTracking.status, 404);
  const authorizedTracking = await request(`/api/orders/${order.id}/status`, {
    headers: { 'X-Order-Tracking-Token': order.trackingToken }
  });
  assert.equal(authorizedTracking.status, 200);
  const tracking = await authorizedTracking.json();
  assert.equal(tracking.customer, undefined);
  assert.equal(tracking.paymentStatus, 'Pending review');

  const deliveryDenied = await request(`/api/admin/orders/${order.id}`, {
    method: 'PATCH',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ status: 'In Transit' })
  });
  assert.equal(deliveryDenied.status, 409);

  const paymentReview = await request(`/api/admin/orders/${order.id}/payment`, {
    method: 'PATCH',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ paymentStatus: 'Confirmed' })
  });
  assert.equal(paymentReview.status, 200);
  assert.equal((await paymentReview.json()).status, 'Processing');
  assert.equal((await (await request('/api/admin/products')).json())
    .find(item => item.id === createdProduct.id).stock, 10);
  const oversellReview = await request(`/api/admin/orders/${oversellOrder.id}/payment`, {
    method: 'PATCH',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ paymentStatus: 'Confirmed' })
  });
  assert.equal(oversellReview.status, 409);
  assert.equal((await (await request('/api/admin/products')).json())
    .find(item => item.id === createdProduct.id).stock, 10);
  const zeroStockProduct = { ...createdProduct, stock: 0 };
  const zeroStockUpdate = await request(`/api/admin/products/${createdProduct.id}`, {
    method: 'PUT',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(zeroStockProduct)
  });
  assert.equal(zeroStockUpdate.status, 200);
  const soldOutForm = new FormData();
  soldOutForm.set('order', JSON.stringify({
    customer: 'Last Customer',
    phone: '08022222222',
    address: 'Another address',
    senderAccountName: 'Last Sender',
    items: [{ productId: createdProduct.id, unit: '1 kg', quantity: 1 }]
  }));
  soldOutForm.set('receipt', new Blob([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  ], { type: 'image/png' }), 'receipt.png');
  const soldOutOrder = await request('/api/orders', {
    method: 'POST',
    headers: { Origin: origin },
    body: soldOutForm
  });
  assert.equal(soldOutOrder.status, 409);
  const repeatedPaymentReview = await request(`/api/admin/orders/${order.id}/payment`, {
    method: 'PATCH',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ paymentStatus: 'Rejected' })
  });
  assert.equal(repeatedPaymentReview.status, 409);

  const updatedOrderResponse = await request(`/api/admin/orders/${order.id}`, {
    method: 'PATCH',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ status: 'Delivered' })
  });
  assert.equal(updatedOrderResponse.status, 200);
  assert.equal((await updatedOrderResponse.json()).status, 'Delivered');
  const updatedTracking = await request(`/api/orders/${order.id}/status`, {
    headers: { 'X-Order-Tracking-Token': order.trackingToken }
  });
  assert.equal((await updatedTracking.json()).status, 'Delivered');

  const migration = await request('/api/admin/import-legacy-data', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({
      products: [{
        id: 'PRD-LEGACY-1',
        name: 'Legacy Beans',
        category: 'Grains & Flours',
        unit: '1 kg',
        price: 1800,
        stock: 5,
        description: 'Imported browser-saved product',
        image: 'https://example.com/legacy-beans.jpg'
      }],
      orders: [{
        id: 'ORD-LEGACY-1',
        customer: 'Legacy Customer',
        phone: '08000000000',
        address: 'Legacy address',
        items: [{ name: 'Legacy Beans', quantity: 1, price: 1800 }],
        subtotal: 1800,
        discount: 0,
        total: 1800,
        status: 'Processing'
      }]
    })
  });
  assert.equal(migration.status, 200);
  const imported = await migration.json();
  assert.equal(imported.productCount, 1);
  assert.equal(imported.orderCount, 1);
  assert.equal(imported.trackingTokens.length, 1);
});

test('announcement management is protected and only active announcements are public', async () => {
  const baseAnnouncement = {
    heading: 'Weekend pantry offer',
    description: 'Save on pantry favourites this weekend.',
    image: 'https://example.com/promotion.jpg',
    buttonText: 'Shop now',
    destination: '/?promotion=weekend',
    active: false,
    featured: false
  };
  const invalidDestination = await request('/api/admin/announcements', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ ...baseAnnouncement, destination: 'javascript:alert(1)' })
  });
  assert.equal(invalidDestination.status, 400);

  const inactiveResponse = await request('/api/admin/announcements', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(baseAnnouncement)
  });
  assert.equal(inactiveResponse.status, 201);
  const inactive = await inactiveResponse.json();
  assert.deepEqual(await (await request('/api/announcements')).json(), []);

  const firstResponse = await request('/api/admin/announcements', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ ...baseAnnouncement, active: true, featured: true })
  });
  assert.equal(firstResponse.status, 201);
  const first = await firstResponse.json();

  const secondResponse = await request('/api/admin/announcements', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ ...baseAnnouncement, heading: 'Fresh arrivals', active: true })
  });
  assert.equal(secondResponse.status, 201);
  const second = await secondResponse.json();

  const featureResponse = await request(`/api/admin/announcements/${second.id}`, {
    method: 'PUT',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ ...second, featured: true })
  });
  assert.equal(featureResponse.status, 200);
  const publicAnnouncements = await (await request('/api/announcements')).json();
  assert.deepEqual(publicAnnouncements.map(item => item.id), [second.id, first.id]);
  assert.equal(publicAnnouncements.some(item => item.id === inactive.id), false);

  const adminAnnouncements = await (await request('/api/admin/announcements')).json();
  assert.equal(adminAnnouncements.filter(item => item.featured).length, 1);

  const deactivateResponse = await request(`/api/admin/announcements/${second.id}`, {
    method: 'PUT',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ ...second, featured: false, active: false })
  });
  assert.equal(deactivateResponse.status, 200);
  assert.deepEqual(
    (await (await request('/api/announcements')).json()).map(item => item.id),
    [first.id]
  );

  const deleteResponse = await request(`/api/admin/announcements/${inactive.id}`, {
    method: 'DELETE',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(deleteResponse.status, 204);
});

test('logout revokes the server-side session and subsequent access is denied', async () => {
  const logout = await request('/api/admin/logout', {
    method: 'POST',
    headers: { Origin: origin, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(logout.status, 204);

  const session = await request('/api/admin/session');
  assert.equal(session.status, 401);
});

