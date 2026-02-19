const express = require('express');

function createOrderRoutes(db) {
    const router = express.Router();

    // GET all orders with Supplier Name
    router.get('/', (req, res) => {
        try {
            const stmt = db.prepare(`
                SELECT o.*, s.name as supplier_name 
                FROM orders o 
                LEFT JOIN suppliers s ON o.supplier_id = s.id 
                ORDER BY o.date DESC
            `);
            const orders = stmt.all();
            res.json(orders);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST create order
    router.post('/', (req, res) => {
        try {
            const { supplier_id, date, amount_invoiced, amount_received } = req.body;

            if (!supplier_id) return res.status(400).json({ error: 'Proveedor obligatorio' });

            const stmt = db.prepare(`
                INSERT INTO orders (supplier_id, date, amount_invoiced, amount_received) 
                VALUES (?, ?, ?, ?)
            `);

            // If date is not provided, DB defaults to CURRENT_TIMESTAMP, but better to control it
            const orderDate = date || new Date().toISOString();

            const info = stmt.run(supplier_id, orderDate, amount_invoiced || 0, amount_received || 0);
            res.status(201).json({
                id: info.lastInsertRowid,
                supplier_id,
                date: orderDate,
                amount_invoiced: amount_invoiced || 0,
                amount_received: amount_received || 0
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // PUT update order
    router.put('/:id', (req, res) => {
        try {
            const { supplier_id, date, amount_invoiced, amount_received } = req.body;
            const id = req.params.id;

            if (!supplier_id) return res.status(400).json({ error: 'Proveedor obligatorio' });

            const stmt = db.prepare(`
                UPDATE orders 
                SET supplier_id = ?, date = ?, amount_invoiced = ?, amount_received = ?
                WHERE id = ?
            `);

            const orderDate = date || new Date().toISOString();

            const info = stmt.run(supplier_id, orderDate, amount_invoiced || 0, amount_received || 0, id);

            if (info.changes > 0) {
                res.json({
                    id,
                    supplier_id,
                    date: orderDate,
                    amount_invoiced: amount_invoiced || 0,
                    amount_received: amount_received || 0
                });
            } else {
                res.status(404).json({ error: 'Order not found' });
            }
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });




    // GET order items with product details
    router.get('/:id/items', (req, res) => {
        try {
            const stmt = db.prepare(`
                SELECT 
                    oi.id,
                    oi.order_id,
                    oi.product_id,
                    oi.quantity,
                    oi.unit_cost as cost,
                    p.name as product_name,
                    p.sku,
                    p.barcode,
                    p.category,
                    (oi.quantity * oi.unit_cost) as subtotal
                FROM order_items oi
                LEFT JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = ?
            `);
            const items = stmt.all(req.params.id);
            res.json(items);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST add item to order
    router.post('/:id/items', (req, res) => {
        try {
            const { product_id, quantity, cost } = req.body;
            const order_id = req.params.id;

            if (!product_id || !quantity) {
                return res.status(400).json({ error: 'product_id and quantity required' });
            }

            const stmt = db.prepare(`
                INSERT INTO order_items (order_id, product_id, quantity, unit_cost) 
                VALUES (?, ?, ?, ?)
            `);

            const info = stmt.run(order_id, product_id, quantity || 0, cost || 0);

            res.status(201).json({
                id: info.lastInsertRowid,
                order_id,
                product_id,
                quantity,
                cost: cost || 0
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // DELETE order item
    router.delete('/:id/items/:itemId', (req, res) => {
        try {
            const stmt = db.prepare('DELETE FROM order_items WHERE id = ? AND order_id = ?');
            const info = stmt.run(req.params.itemId, req.params.id);

            if (info.changes > 0) {
                res.json({ message: 'Item removed' });
            } else {
                res.status(404).json({ error: 'Item not found' });
            }
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // PUT update order status
    router.put('/:id/status', (req, res) => {
        try {
            const { status } = req.body;
            const validStatuses = ['draft', 'confirmed', 'received'];

            if (!validStatuses.includes(status)) {
                return res.status(400).json({ error: 'Invalid status' });
            }

            const stmt = db.prepare('UPDATE orders SET status = ? WHERE id = ?');
            const info = stmt.run(status, req.params.id);

            if (info.changes > 0) {
                res.json({ id: req.params.id, status });
            } else {
                res.status(404).json({ error: 'Order not found' });
            }
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // POST Import CSV
    const multer = require('multer');
    const upload = multer({ dest: 'uploads/' });
    const csv = require('csv-parser');
    const fs = require('fs');

    router.post('/import-csv', upload.single('file'), (req, res) => {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        console.log('📂 Processing CSV Import:', req.file.path);
        const results = [];
        fs.createReadStream(req.file.path)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => {
                try {
                    if (results.length === 0) {
                        return res.status(400).json({ error: 'El archivo CSV está vacío' });
                    }
                    console.log(`📊 Loaded ${results.length} rows. Starting processing...`);

                    // Helpers
                    const findSupplier = db.prepare('SELECT id FROM suppliers WHERE name = ? COLLATE NOCASE');
                    const createSupplier = db.prepare('INSERT INTO suppliers (name) VALUES (?)');

                    const findCategory = db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE');
                    const createCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');

                    const getProductByBarcode = db.prepare('SELECT id, stock FROM products WHERE barcode = ?');
                    const updateStock = db.prepare('UPDATE products SET stock = stock + ? WHERE barcode = ?');
                    const insertProduct = db.prepare(`
                        INSERT INTO products (barcode, sku, name, cost, price, category, supplier_id, stock)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `);

                    const insertOrder = db.prepare(`
                        INSERT INTO orders (supplier_id, date, amount_invoiced, amount_received, external_id)
                        VALUES (?, ?, ?, ?, ?)
                    `);

                    const insertOrderItem = db.prepare(`
                        INSERT INTO order_items (order_id, product_sku, quantity, unit_cost)
                        VALUES (?, ?, ?, ?)
                    `);

                    const transaction = db.transaction((rows) => {
                        const createdOrders = [];
                        const groups = new Map();

                        // 1. Group by Supplier AND Date
                        for (const row of rows) {
                            const rawSupplier = row.PROVEEDOR ? row.PROVEEDOR.trim() : 'General';
                            let dateStr = row.FECHA ? row.FECHA.trim() : new Date().toISOString();
                            if (!row.FECHA || row.FECHA.trim() === '') dateStr = new Date().toISOString();
                            const externalId = row.ID_PEDIDO || row.NUMERO_FACTURA || row.NUMERO || null;

                            const key = `${rawSupplier}|${dateStr}|${externalId || 'no_id'}`;
                            if (!groups.has(key)) {
                                groups.set(key, { supplier: rawSupplier, date: dateStr, external_id: externalId, items: [] });
                            }
                            groups.get(key).items.push(row);
                        }
                        console.log(`🧩 Found ${groups.size} unique order groups (Supplier + Date).`);

                        // 2. Process Groups
                        for (const group of groups.values()) {
                            const { supplier, date, items } = group;

                            // A. Handle Supplier
                            let supplierId;
                            const existingSup = findSupplier.get(supplier);
                            if (existingSup) {
                                supplierId = existingSup.id;
                            } else {
                                console.log(`✨ Creating New Supplier: ${supplier}`);
                                const info = createSupplier.run(supplier);
                                supplierId = info.lastInsertRowid;
                            }

                            // B. Calculate Order Total
                            const totalCost = items.reduce((sum, item) => {
                                const q = parseFloat(item.CANTIDAD) || 0;
                                const c = parseFloat(item.COSTO_UNITARIO) || 0;
                                return sum + (q * c);
                            }, 0);

                            // C. Create Order
                            const orderRes = insertOrder.run(supplierId, date, totalCost, totalCost);
                            const orderId = orderRes.lastInsertRowid;
                            createdOrders.push(orderId);

                            // D. Process Items
                            for (const item of items) {
                                const barcode = item.C_DE_BARRA ? item.C_DE_BARRA.trim() : (item.SKU ? item.SKU.trim() : null);
                                const sku = item.SKU ? item.SKU.trim() : barcode;
                                const name = item.NOMBRE_PRODUCTO || `Producto ${sku}`;
                                const categoryName = item.CATEGORIA ? item.CATEGORIA.trim() : 'General';
                                const qty = parseFloat(item.CANTIDAD) || 0;
                                const cost = parseFloat(item.COSTO_UNITARIO) || 0;

                                if (!barcode) {
                                    console.warn('⚠️ Row missing Barcode/SKU, skipping:', item);
                                    continue;
                                }

                                // Handle Category
                                if (categoryName) {
                                    const existCat = findCategory.get(categoryName);
                                    if (!existCat) {
                                        createCategory.run(categoryName);
                                    }
                                }

                                // Link Item to Order
                                insertOrderItem.run(orderId, barcode, qty, cost);
                                console.log(`   ➕ Added Item: ${sku} (${name}) x${qty}`);

                                // Handle Product (Upsert)
                                const product = getProductByBarcode.get(barcode);
                                if (product) {
                                    updateStock.run(qty, barcode);
                                } else {
                                    console.log(`📦 Creating New Product: ${name} (${barcode})`);
                                    const price = cost * 1.5; // Default markup
                                    insertProduct.run(barcode, sku, name, cost, price, categoryName, supplierId, qty);
                                }
                            }
                        }
                        return { createdOrders, groupCount: groups.size };
                    });

                    const { createdOrders: newOrderIds, groupCount } = transaction(results);

                    fs.unlinkSync(req.file.path);
                    console.log(`✅ Import Success. Created Orders: ${newOrderIds.join(', ')}`);
                    res.json({
                        message: 'Importación exitosa',
                        ordersCreated: newOrderIds.length,
                        details: `Se procesaron ${groupCount} grupos de pedidos.`
                    });

                } catch (e) {
                    console.error("❌ Import Error:", e);
                    res.status(500).json({ error: e.message });
                }
            });
    });

    // DELETE order
    router.delete('/:id', (req, res) => {
        try {
            // Cascade delete handles items, but let's be safe if no cascade
            db.prepare('DELETE FROM order_items WHERE order_id = ?').run(req.params.id);
            const stmt = db.prepare('DELETE FROM orders WHERE id = ?');
            const info = stmt.run(req.params.id);
            if (info.changes > 0) res.json({ message: 'Order deleted' });
            else res.status(404).json({ error: 'Order not found' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}

module.exports = createOrderRoutes;
