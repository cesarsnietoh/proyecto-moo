const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// CRITICAL: Use a fixed database location to avoid multiple database instances
// When running as .exe, use the directory where the .exe is located
// This ensures ALWAYS the same database regardless of where the user runs the app from
const getDbPath = () => {
  // If running as packaged exe, use exe directory
  // Otherwise use current directory (for development)
  if (process.pkg) {
    // Running as packaged executable
    return path.join(path.dirname(process.execPath), 'database.db');
  } else {
    // Development mode
    return path.join(process.cwd(), 'database.db');
  }
};

const DB_PATH = getDbPath();

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

function initDB() {
  const db = new Database(DB_PATH, { verbose: console.log });
  console.log('Connected to SQLite database at', DB_PATH);

  // Enable WAL mode for better concurrency
  db.pragma('journal_mode = WAL');

  // Create tables
  const createProductsTable = `
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT UNIQUE NOT NULL,
      sku TEXT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      cost REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      stock INTEGER DEFAULT 0,
      margin REAL DEFAULT 0,
      ref_price REAL DEFAULT 0,
      promo_price REAL DEFAULT 0,
      ppum_enabled INTEGER DEFAULT 0,
      measure_pq REAL DEFAULT 0,
      unit_measure TEXT,
      unit_ppum TEXT,
      ppum_price REAL DEFAULT 0,
      description TEXT,
      category TEXT,
      supplier_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `;

  const createMovementsTable = `
    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT CHECK(type IN ('IN', 'OUT', 'SALE', 'ADJUSTMENT')) NOT NULL,
      quantity INTEGER NOT NULL,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `;

  const createSuppliersTable = `
    CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        contact TEXT,
        phone TEXT,
        email TEXT
    );
  `;

  const createCategoriesTable = `
    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
    );
  `;

  db.exec(createProductsTable);
  db.exec(createMovementsTable);
  db.exec(createSuppliersTable);
  db.exec(createCategoriesTable);

  const createOrdersTable = `
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER,
        date DATETIME DEFAULT CURRENT_TIMESTAMP,
        amount_invoiced REAL DEFAULT 0,
        amount_received REAL DEFAULT 0,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `;
  db.exec(createOrdersTable);

  const createOrderItemsTable = `
    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_sku TEXT,
        quantity REAL DEFAULT 0,
        unit_cost REAL DEFAULT 0,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `;
  db.exec(createOrderItemsTable);

  // Migration helper
  try {
    const tableInfo = db.pragma('table_info(products)');
    const columns = tableInfo.map(c => c.name);

    if (!columns.includes('sku')) db.exec('ALTER TABLE products ADD COLUMN sku TEXT');
    if (!columns.includes('cost')) db.exec('ALTER TABLE products ADD COLUMN cost REAL DEFAULT 0');
    if (!columns.includes('discount')) db.exec('ALTER TABLE products ADD COLUMN discount REAL DEFAULT 0');
    if (!columns.includes('category')) db.exec('ALTER TABLE products ADD COLUMN category TEXT');

    // New Fields for Advanced Form (v3.3)
    if (!columns.includes('margin')) db.exec('ALTER TABLE products ADD COLUMN margin REAL DEFAULT 0');
    if (!columns.includes('ref_price')) db.exec('ALTER TABLE products ADD COLUMN ref_price REAL DEFAULT 0');
    if (!columns.includes('promo_price')) db.exec('ALTER TABLE products ADD COLUMN promo_price REAL DEFAULT 0');
    if (!columns.includes('ppum_enabled')) db.exec('ALTER TABLE products ADD COLUMN ppum_enabled INTEGER DEFAULT 0');
    if (!columns.includes('measure_pq')) db.exec('ALTER TABLE products ADD COLUMN measure_pq REAL DEFAULT 0');
    if (!columns.includes('unit_measure')) db.exec('ALTER TABLE products ADD COLUMN unit_measure TEXT');
    if (!columns.includes('unit_ppum')) db.exec('ALTER TABLE products ADD COLUMN unit_ppum TEXT');
    if (!columns.includes('ppum_price')) db.exec('ALTER TABLE products ADD COLUMN ppum_price REAL DEFAULT 0');

    // Ensure supplier_id exists (from previous step)
    if (!columns.includes('supplier_id')) db.exec('ALTER TABLE products ADD COLUMN supplier_id INTEGER REFERENCES suppliers(id)');

    // Migration for Suppliers Table
    const supplierInfo = db.pragma('table_info(suppliers)');
    const supplierColumns = supplierInfo.map(c => c.name);

    if (!supplierColumns.includes('contact')) db.exec('ALTER TABLE suppliers ADD COLUMN contact TEXT');
    if (!supplierColumns.includes('phone')) db.exec('ALTER TABLE suppliers ADD COLUMN phone TEXT');
    if (!supplierColumns.includes('email')) db.exec('ALTER TABLE suppliers ADD COLUMN email TEXT');

    // Migration for Orders Table (v3.4 - External ID)
    const orderInfo = db.pragma('table_info(orders)');
    const orderColumns = orderInfo.map(c => c.name);
    if (!orderColumns.includes('external_id')) db.exec('ALTER TABLE orders ADD COLUMN external_id TEXT');
    if (!orderColumns.includes('status')) db.exec('ALTER TABLE orders ADD COLUMN status TEXT DEFAULT "draft"');

    // Migration for Order Items Table (v3.6 - Product ID instead of SKU)
    const orderItemsInfo = db.pragma('table_info(order_items)');
    const orderItemsColumns = orderItemsInfo.map(c => c.name);
    if (!orderItemsColumns.includes('product_id')) {
      db.exec('ALTER TABLE order_items ADD COLUMN product_id INTEGER REFERENCES products(id)');
      // Attempt to migrate existing data from product_sku to product_id
      try {
        const items = db.prepare('SELECT id, product_sku FROM order_items WHERE product_sku IS NOT NULL').all();
        const updateStmt = db.prepare('UPDATE order_items SET product_id = ? WHERE id = ?');
        const findProduct = db.prepare('SELECT id FROM products WHERE sku = ? OR barcode = ?');
        for (const item of items) {
          const product = findProduct.get(item.product_sku, item.product_sku);
          if (product) {
            updateStmt.run(product.id, item.id);
          }
        }
      } catch (migrationError) {
        console.log('Order items migration note:', migrationError.message);
      }
    }

    // Migration for Categories Table (v3.5 - Subcategories)
    const categoryInfo = db.pragma('table_info(categories)');
    const categoryColumns = categoryInfo.map(c => c.name);
    try {
      db.exec('ALTER TABLE categories ADD COLUMN parent_id INTEGER REFERENCES categories(id)');
    } catch (e) {
      // Ignore error if column already exists
      console.log('Migration note: parent_id column might already exist');
    }

    // Reception Audit Tables (CHEQUEO Module)
    db.exec(`
    CREATE TABLE IF NOT EXISTS receptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'draft',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `);

    db.exec(`
    CREATE TABLE IF NOT EXISTS reception_expected (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reception_id INTEGER NOT NULL,
      product_sku TEXT,
      product_name TEXT,
      quantity INTEGER DEFAULT 0,
      price REAL DEFAULT 0,
      FOREIGN KEY (reception_id) REFERENCES receptions(id) ON DELETE CASCADE
    );
  `);

    db.exec(`
    CREATE TABLE IF NOT EXISTS reception_received (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reception_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER DEFAULT 0,
      FOREIGN KEY (reception_id) REFERENCES receptions(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  } catch (e) {
    console.log('Migration note:', e.message);
  }

  return db;
}

function closeDB(db) {
  if (db) {
    console.log('Closing SQLite database connection...');
    db.close();
    console.log('Database closed.');
  }
}

module.exports = { initDB, closeDB };
