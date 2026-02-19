const express = require('express');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

// Get all receptions
router.get('/', (req, res) => {
    try {
        const db = req.app.get('db');
        console.log('Fetching receptions...');
        const receptions = db.prepare(`
      SELECT r.*, s.name as supplier_name,
        (SELECT COUNT(*) FROM reception_expected WHERE reception_id = r.id) as expected_count,
        (SELECT COUNT(*) FROM reception_received WHERE reception_id = r.id) as received_count
      FROM receptions r
      LEFT JOIN suppliers s ON r.supplier_id = s.id
      ORDER BY r.created_at DESC
    `).all();
        console.log(`Found ${receptions.length} receptions`);
        res.json(receptions);
    } catch (error) {
        console.error('Error in GET /receptions:', error);
        res.status(500).json({ error: error.message });
    }
});

// Create new reception
router.post('/', (req, res) => {
    try {
        const db = req.app.get('db');
        const { supplier_id, date, status } = req.body;

        const result = db.prepare(`
      INSERT INTO receptions (supplier_id, date, status)
      VALUES (?, datetime('now'), ?)
    `).run(supplier_id, status || 'draft');

        res.json({ id: result.lastInsertRowid, message: 'Reception created' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get reception by ID
router.get('/:id', (req, res) => {
    try {
        const db = req.app.get('db');
        const reception = db.prepare(`
      SELECT r.*, s.name as supplier_name
      FROM receptions r
      LEFT JOIN suppliers s ON r.supplier_id = s.id
      WHERE r.id = ?
    `).get(req.params.id);

        if (!reception) {
            return res.status(404).json({ error: 'Reception not found' });
        }

        res.json(reception);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Upload expected items (CSV) - TAB 1
router.post('/:id/upload-expected', upload.single('file'), async (req, res) => {
    try {
        const db = req.app.get('db');
        const receptionId = req.params.id;
        const results = [];

        // Clear previous expected items
        db.prepare('DELETE FROM reception_expected WHERE reception_id = ?').run(receptionId);

        // Parse CSV
        fs.createReadStream(req.file.path)
            .pipe(csv())
            .on('data', (row) => {
                results.push({
                    sku: row.SKU || row.sku,
                    name: row.NOMBRE || row.nombre || row.name || row.NAME,
                    quantity: parseInt(row.CANTIDAD || row.cantidad || row.quantity || row.QUANTITY || 0),
                    price: parseFloat(row.PRECIO || row.precio || row.price || row.PRICE || 0)
                });
            })
            .on('end', () => {
                // Insert expected items
                const insertStmt = db.prepare(`
          INSERT INTO reception_expected (reception_id, product_sku, product_name, quantity, price)
          VALUES (?, ?, ?, ?, ?)
        `);

                const insertMany = db.transaction((items) => {
                    for (const item of items) {
                        insertStmt.run(receptionId, item.sku, item.name, item.quantity, item.price);
                    }
                });

                insertMany(results);

                // Clean up uploaded file
                fs.unlinkSync(req.file.path);

                res.json({ message: `${results.length} items loaded`, count: results.length });
            });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Upload expected items (JSON) - Better for client-side parsing
router.post('/:id/expected-json', async (req, res) => {
    try {
        const db = req.app.get('db');
        const receptionId = req.params.id;
        const { items } = req.body;

        if (!items || !Array.isArray(items)) {
            return res.status(400).json({ error: 'Invalid items array' });
        }

        const insertStmt = db.prepare(`
            INSERT INTO reception_expected (reception_id, product_sku, product_name, quantity, price)
            VALUES (?, ?, ?, ?, ?)
        `);

        // Transaction to replace items
        const replaceItems = db.transaction((itemList) => {
            // Delete old
            db.prepare('DELETE FROM reception_expected WHERE reception_id = ?').run(receptionId);

            // Insert new
            for (const item of itemList) {
                insertStmt.run(receptionId, item.sku, item.name, item.quantity, item.price);
            }
        });

        replaceItems(items);

        res.json({ message: 'Items updated', count: items.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update reception (supplier, status, etc)
router.put('/:id', (req, res) => {
    try {
        const db = req.app.get('db');
        const { supplier_id, status } = req.body;

        let query = 'UPDATE receptions SET ';
        const params = [];
        const updates = [];

        if (supplier_id) {
            updates.push('supplier_id = ?');
            params.push(supplier_id);
        }
        if (status) {
            updates.push('status = ?');
            params.push(status);
        }

        if (updates.length === 0) {
            return res.json({ message: 'No changes' });
        }

        query += updates.join(', ');

        query += ' WHERE id = ?';
        params.push(req.params.id);

        db.prepare(query).run(...params);
        res.json({ message: 'Updated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE expected items
router.delete('/:id/expected', (req, res) => {
    try {
        const db = req.app.get('db');
        db.prepare('DELETE FROM reception_expected WHERE reception_id = ?').run(req.params.id);
        res.json({ message: 'Expected items cleared' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get expected items - TAB 1
router.get('/:id/expected', (req, res) => {
    try {
        const db = req.app.get('db');
        const items = db.prepare(`
      SELECT * FROM reception_expected
      WHERE reception_id = ?
      ORDER BY id
    `).all(req.params.id);

        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get received items - TAB 2
router.get('/:id/received', (req, res) => {
    try {
        const db = req.app.get('db');
        const items = db.prepare(`
      SELECT 
        rr.id,
        rr.reception_id,
        rr.product_id,
        rr.quantity,
        p.name as product_name,
        p.sku,
        p.barcode,
        p.category
      FROM reception_received rr
      JOIN products p ON rr.product_id = p.id
      WHERE rr.reception_id = ?
      ORDER BY rr.id
    `).all(req.params.id);

        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add received item (pistoleo) - TAB 2
router.post('/:id/received', (req, res) => {
    try {
        const db = req.app.get('db');
        let { product_id, quantity, sku, name, price, barcode } = req.body;

        // If no product_id (new item from CSV or manual scan), try to find or create product
        if (!product_id && (sku || barcode)) {
            // 1. Try to find by SKU/Barcode
            const existingProduct = db.prepare(`
                SELECT id FROM products WHERE sku = ? OR barcode = ? OR barcode = ? OR sku = ?
            `).get(sku, barcode, sku, barcode);

            if (existingProduct) {
                product_id = existingProduct.id;
            } else {
                // 2. Create new product
                // Check if it exists in expected items (CSV load) to get details
                const expectedItem = db.prepare(`
                    SELECT product_name, price FROM reception_expected 
                    WHERE reception_id = ? AND product_sku = ?
                `).get(req.params.id, sku || barcode);

                const finalName = expectedItem ? expectedItem.product_name : (name || 'Producto Nuevo (Escaneado)');
                const finalPrice = expectedItem ? expectedItem.price : (price || 0);

                // Default category ID 1 (General) if not specified - ensure it exists or use NULL
                const result = db.prepare(`
                    INSERT INTO products (name, sku, barcode, price, cost, stock, category)
                    VALUES (?, ?, ?, ?, ?, 0, 'General')
                `).run(
                    finalName,
                    sku || barcode,
                    barcode || sku,
                    finalPrice * 1.5, // Mock price logic
                    finalPrice
                );

                product_id = result.lastInsertRowid;
            }
        }

        if (!product_id) {
            return res.status(400).json({ error: 'Product ID or valid SKU/Barcode required' });
        }

        // Check if product already exists in this reception
        const existing = db.prepare(`
      SELECT id, quantity FROM reception_received
      WHERE reception_id = ? AND product_id = ?
    `).get(req.params.id, product_id);

        if (existing) {
            // Update quantity
            db.prepare(`
        UPDATE reception_received
        SET quantity = quantity + ?
        WHERE id = ?
      `).run(quantity, existing.id);

            res.json({ message: 'Quantity updated', id: existing.id, product_id });
        } else {
            // Insert new
            const result = db.prepare(`
        INSERT INTO reception_received (reception_id, product_id, quantity)
        VALUES (?, ?, ?)
      `).run(req.params.id, product_id, quantity);

            res.json({ message: 'Item added', id: result.lastInsertRowid, product_id });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Duplicate reception
router.post('/:id/duplicate', (req, res) => {
    try {
        const db = req.app.get('db');
        const oldId = req.params.id;

        // 1. Get old reception info
        const oldReception = db.prepare('SELECT supplier_id FROM receptions WHERE id = ?').get(oldId);
        if (!oldReception) return res.status(404).json({ error: 'Reception not found' });

        // 2. Create new reception
        const newRecResult = db.prepare(`
            INSERT INTO receptions (supplier_id, date, status)
            VALUES (?, datetime('now'), 'draft')
        `).run(oldReception.supplier_id);

        const newId = newRecResult.lastInsertRowid;

        // 3. Copy expected items
        const expectedItems = db.prepare('SELECT * FROM reception_expected WHERE reception_id = ?').all(oldId);

        const insertStmt = db.prepare(`
            INSERT INTO reception_expected (reception_id, product_sku, product_name, quantity, price)
            VALUES (?, ?, ?, ?, ?)
        `);

        const insertMany = db.transaction((items) => {
            for (const item of items) {
                insertStmt.run(newId, item.product_sku, item.product_name, item.quantity, item.price);
            }
        });

        insertMany(expectedItems);

        res.json({ id: newId, message: 'Reception duplicated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete received item - TAB 2
router.delete('/:id/received/:itemId', (req, res) => {
    try {
        const db = req.app.get('db');
        db.prepare('DELETE FROM reception_received WHERE id = ?').run(req.params.itemId);
        res.json({ message: 'Item removed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get comparison report - TAB 3
router.get('/:id/comparison', (req, res) => {
    try {
        const db = req.app.get('db');
        const receptionId = req.params.id;

        // Get expected items
        const expected = db.prepare(`
      SELECT * FROM reception_expected WHERE reception_id = ?
    `).all(receptionId);

        // Get received items with product info
        const received = db.prepare(`
      SELECT 
        rr.*,
        p.sku,
        p.barcode,
        p.name as product_name,
        p.price
      FROM reception_received rr
      JOIN products p ON rr.product_id = p.id
      WHERE rr.reception_id = ?
    `).all(receptionId);

        const matches = [];
        const missing = [];
        const extras = [];

        // Compare expected vs received
        for (const exp of expected) {
            const rec = received.find(r => r.sku === exp.product_sku || r.barcode === exp.product_sku);

            if (!rec) {
                // Not received at all
                missing.push({
                    sku: exp.product_sku,
                    name: exp.product_name,
                    expected: exp.quantity,
                    received: 0,
                    difference: -exp.quantity,
                    price: exp.price,
                    expectedTotal: exp.quantity * exp.price,
                    receivedTotal: 0,
                    valueDiff: -(exp.quantity * exp.price)
                });
            } else if (rec.quantity === exp.quantity) {
                // Perfect match
                matches.push({
                    product_sku: exp.product_sku,
                    product_name: exp.product_name,
                    quantity: exp.quantity,
                    receivedQty: rec.quantity,
                    price: exp.price,
                    total: exp.quantity * exp.price
                });
            } else if (rec.quantity < exp.quantity) {
                // Deficit (Missing)
                missing.push({
                    product_sku: exp.product_sku,
                    product_name: exp.product_name,
                    quantity: exp.quantity,
                    receivedQty: rec.quantity,
                    difference: rec.quantity - exp.quantity,
                    price: exp.price,
                    expectedTotal: exp.quantity * exp.price,
                    receivedTotal: rec.quantity * exp.price,
                    valueDiff: (rec.quantity - exp.quantity) * exp.price
                });
            } else {
                // Surplus (Received MORE than expected) -> Add to EXTRA
                extras.push({
                    sku: exp.product_sku,
                    barcode: exp.product_sku, // fallback
                    product_name: exp.product_name,
                    quantity: rec.quantity - exp.quantity, // Only the extra amount
                    total: (rec.quantity - exp.quantity) * exp.price,
                    price: exp.price,
                    isSurplus: true // Flag to distinguish from "New" items
                });

                // Also add the "Matched" part to matches? 
                // Usually clearer to show "Expected 10, Received 12" -> 
                // 10 Match, 2 Extra.
                matches.push({
                    product_sku: exp.product_sku,
                    product_name: exp.product_name,
                    quantity: exp.quantity,
                    receivedQty: exp.quantity, // Cap at expected for match
                    price: exp.price,
                    total: exp.quantity * exp.price
                });
            }
        }

        // Find totally NEW extras (received but not in expected list at all)
        for (const rec of received) {
            const exp = expected.find(e => e.product_sku === rec.sku || e.product_sku === rec.barcode);
            if (!exp) {
                // Calculate price for new items (mock or from product)
                // We need to fetch price from product table join (rec has it?) -> yes rec is from DB join
                // But we need to use a price: rec.price might not be in the select? 
                // The query selects rr.*, p.sku, p.barcode, p.name. 
                // Does it select p.price? No.
                // We should update the query to select p.price too.

                const estimatedPrice = 0; // Or fetch it clearly.

                extras.push({
                    sku: rec.sku,
                    barcode: rec.barcode,
                    product_name: rec.product_name,
                    quantity: rec.quantity,
                    total: 0, // No price known from expected
                    price: 0,
                    isSurplus: false
                });
            }
        }

        res.json({ matches, missing, extras });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete reception
router.delete('/:id', (req, res) => {
    try {
        const db = req.app.get('db');
        db.prepare('DELETE FROM receptions WHERE id = ?').run(req.params.id);
        res.json({ message: 'Reception deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
