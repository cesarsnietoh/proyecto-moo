const express = require('express');
const { printProductLabel } = require('../bartender');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

function createProductRoutes(db) {
    const router = express.Router();

    // GET all products (with optional search)
    router.get('/', (req, res) => {
        try {
            const { search } = req.query;
            let query = `
        SELECT p.*, s.name as supplier_name 
        FROM products p 
        LEFT JOIN suppliers s ON p.supplier_id = s.id 
        ORDER BY p.created_at DESC
      `;
            let params = [];

            if (search) {
                query = `
            SELECT p.*, s.name as supplier_name 
            FROM products p 
            LEFT JOIN suppliers s ON p.supplier_id = s.id 
            WHERE p.name LIKE ? OR p.barcode LIKE ? 
            ORDER BY p.created_at DESC
        `;
                params = [`%${search}%`, `%${search}%`];
            }

            const stmt = db.prepare(query);
            const products = stmt.all(...params);
            res.json(products);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // GET search products (dedicated endpoint for better autocomplete)
    router.get('/search', (req, res) => {
        try {
            const { q } = req.query;
            if (!q || q.trim() === '') {
                return res.json([]);
            }

            const searchTerm = `%${q.trim()}%`;
            const stmt = db.prepare(`
                SELECT 
                    p.*,
                    s.name as supplier_name
                FROM products p
                LEFT JOIN suppliers s ON p.supplier_id = s.id
                WHERE 
                    p.name LIKE ? OR 
                    p.sku LIKE ? OR 
                    p.barcode LIKE ? OR
                    p.category LIKE ?
                ORDER BY 
                    CASE 
                        WHEN p.name LIKE ? THEN 1
                        WHEN p.sku LIKE ? THEN 2
                        ELSE 3
                    END,
                    p.name ASC
            `);

            const products = stmt.all(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
            res.json(products);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST clone product (create copy with empty SKU/barcode)
    router.post('/clone/:id', (req, res) => {
        try {
            const originalId = req.params.id;
            const getProduct = db.prepare('SELECT * FROM products WHERE id = ?');
            const product = getProduct.get(originalId);

            if (!product) {
                return res.status(404).json({ error: 'Product not found' });
            }

            // Create copy with all fields except id, sku, barcode, created_at
            const stmt = db.prepare(`
                INSERT INTO products (
                    name, price, cost, discount, stock, category, description, supplier_id,
                    margin, ref_price, promo_price, ppum_enabled, measure_pq, unit_measure, unit_ppum, ppum_price
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const info = stmt.run(
                `${product.name} (Copia)`,
                product.price,
                product.cost,
                product.discount,
                product.stock || 0,
                product.category,
                product.description,
                product.supplier_id,
                product.margin,
                product.ref_price,
                product.promo_price,
                product.ppum_enabled,
                product.measure_pq,
                product.unit_measure,
                product.unit_ppum,
                product.ppum_price
            );

            res.status(201).json({
                id: info.lastInsertRowid,
                message: 'Product cloned successfully. Remember to add SKU and barcode.'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // POST create product
    router.post('/', (req, res) => {
        try {
            const {
                barcode, sku, name, price, cost, discount, category, description, supplier_id,
                margin, ref_price, promo_price, ppum_enabled, measure_pq, unit_measure, unit_ppum, ppum_price
            } = req.body;

            const stmt = db.prepare(`
                INSERT INTO products (
                    barcode, sku, name, price, cost, discount, category, description, supplier_id,
                    margin, ref_price, promo_price, ppum_enabled, measure_pq, unit_measure, unit_ppum, ppum_price
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const info = stmt.run(
                barcode, sku, name, price, cost || 0, discount || 0, category, description, supplier_id,
                margin || 0, ref_price || 0, promo_price || 0, ppum_enabled ? 1 : 0, measure_pq || 0, unit_measure, unit_ppum, ppum_price || 0
            );

            res.status(201).json({ id: info.lastInsertRowid, ...req.body });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // PUT update product
    router.put('/:id', (req, res) => {
        try {
            const {
                barcode, sku, name, price, cost, discount, category, description, supplier_id,
                margin, ref_price, promo_price, ppum_enabled, measure_pq, unit_measure, unit_ppum, ppum_price
            } = req.body;

            const stmt = db.prepare(`
                UPDATE products SET 
                    barcode = ?, sku = ?, name = ?, price = ?, cost = ?, discount = ?, 
                    category = ?, description = ?, supplier_id = ?,
                    margin = ?, ref_price = ?, promo_price = ?, ppum_enabled = ?, 
                    measure_pq = ?, unit_measure = ?, unit_ppum = ?, ppum_price = ?
                WHERE id = ?
            `);

            const info = stmt.run(
                barcode, sku, name, price, cost, discount, category, description, supplier_id,
                margin || 0, ref_price || 0, promo_price || 0, ppum_enabled ? 1 : 0, measure_pq || 0, unit_measure, unit_ppum, ppum_price || 0,
                req.params.id
            );

            if (info.changes > 0) res.json({ id: req.params.id, ...req.body });
            else res.status(404).json({ error: 'Product not found' });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // DELETE product
    router.delete('/:id', (req, res) => {
        try {
            const stmt = db.prepare('DELETE FROM products WHERE id = ?');
            const info = stmt.run(req.params.id);
            if (info.changes > 0) res.json({ message: 'Product deleted' });
            else res.status(404).json({ error: 'Product not found' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST print label
    router.post('/:id/print', async (req, res) => {
        try {
            const stmt = db.prepare('SELECT * FROM products WHERE id = ?');
            const product = stmt.get(req.params.id);

            if (!product) {
                return res.status(404).json({ error: 'Product not found' });
            }

            // Allow overriding quantity in body, else default to 1
            const printQuantity = req.body.quantity || 1;

            await printProductLabel({ ...product, printQuantity });
            res.json({ message: 'Print job sent successfully' });
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to generate print file' });
        }
    });

    // POST Import CSV
    router.post('/import', upload.single('file'), (req, res) => {
        if (!req.file) {
            return res.status(400).json({ error: 'No CSV file uploaded' });
        }

        const results = [];
        fs.createReadStream(req.file.path)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => {
                const transaction = db.transaction((rows) => {
                    for (const row of rows) {
                        try {
                            if (!row.barcode) continue; // Skip if no barcode

                            const existing = db.prepare('SELECT id FROM products WHERE barcode = ?').get(row.barcode);

                            if (existing) {
                                // Dynamic UPDATE based on present keys
                                const updates = [];
                                const params = [];

                                const fields = [
                                    'name', 'price', 'cost', 'discount', 'stock', 'category', 'sku',
                                    'margin', 'ref_price', 'promo_price', 'measure_pq', 'unit_measure', 'unit_ppum', 'ppum_price'
                                ];

                                fields.forEach(field => {
                                    if (row[field] !== undefined && row[field] !== '') {
                                        updates.push(`${field} = ?`);
                                        params.push(row[field]);
                                    }
                                });

                                if (updates.length > 0) {
                                    const sql = `UPDATE products SET ${updates.join(', ')} WHERE barcode = ?`;
                                    params.push(row.barcode);
                                    db.prepare(sql).run(...params);
                                }
                            } else {
                                // INSERT with defaults
                                db.prepare(`
                                    INSERT INTO products (
                                        barcode, sku, name, price, cost, discount, stock, category, 
                                        margin, ref_price, promo_price, measure_pq, unit_measure, unit_ppum, ppum_price
                                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                `).run(
                                    row.barcode,
                                    row.sku || '',
                                    row.name || 'Nuevo Producto',
                                    row.price || 0,
                                    row.cost || 0,
                                    row.discount || 0,
                                    row.stock || 0,
                                    row.category || 'GENERAL',
                                    row.margin || 0,
                                    row.ref_price || 0,
                                    row.promo_price || 0,
                                    row.measure_pq || 0,
                                    row.unit_measure || 'un',
                                    row.unit_ppum || '1 Kg',
                                    row.ppum_price || 0
                                );
                            }
                        } catch (err) {
                            console.error('Row Import Error:', err);
                        }
                    }
                });

                try {
                    transaction(results);
                    fs.unlinkSync(req.file.path);
                    res.json({ message: 'Import completed successfully' });
                } catch (err) {
                    res.status(500).json({ error: 'Import failed: ' + err.message });
                }
            });
    });

    return router;
}

module.exports = createProductRoutes;
