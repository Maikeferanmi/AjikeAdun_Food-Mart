const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

function openDatabase(databasePath, initialProducts) {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role = 'admin'),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      tracking_token_hash TEXT
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      active INTEGER NOT NULL,
      featured INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  const orderColumns = db.prepare('PRAGMA table_info(orders)').all();
  if (!orderColumns.some(column => column.name === 'tracking_token_hash')) {
    db.exec('ALTER TABLE orders ADD COLUMN tracking_token_hash TEXT');
  }

  const seeded = db.prepare('SELECT value FROM settings WHERE key = ?').get('catalog_seeded');
  if (!seeded) {
    const insertProduct = db.prepare('INSERT OR IGNORE INTO products (id, data) VALUES (?, ?)');
    for (const product of initialProducts) {
      insertProduct.run(product.id, JSON.stringify(product));
    }
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('catalog_seeded', 'true');
  }

  return db;
}

function getProducts(db) {
  return db.prepare('SELECT data FROM products ORDER BY rowid').all()
    .map(row => JSON.parse(row.data));
}

function getOrders(db) {
  return db.prepare('SELECT data FROM orders ORDER BY created_at DESC, rowid DESC').all()
    .map(row => JSON.parse(row.data));
}

function getAnnouncements(db, activeOnly = false) {
  const rows = db.prepare(`
    SELECT id, data, active, featured
    FROM announcements
    ${activeOnly ? 'WHERE active = 1' : ''}
    ORDER BY featured DESC, rowid ASC
  `).all();
  return rows.map(row => ({
    id: row.id,
    ...JSON.parse(row.data),
    active: Boolean(row.active),
    featured: Boolean(row.featured)
  }));
}

function getAnnouncement(db, id) {
  const row = db.prepare(`
    SELECT id, data, active, featured FROM announcements WHERE id = ?
  `).get(id);
  return row ? {
    id: row.id,
    ...JSON.parse(row.data),
    active: Boolean(row.active),
    featured: Boolean(row.featured)
  } : null;
}

module.exports = {
  openDatabase,
  getProducts,
  getOrders,
  getAnnouncements,
  getAnnouncement
};
