const express = require('express');

function createSupplierRoutes(db) {
    const router = express.Router();

    // GET all suppliers
    router.get('/', (req, res) => {
        try {
            const stmt = db.prepare('SELECT * FROM suppliers ORDER BY name ASC');
            const suppliers = stmt.all();
            res.json(suppliers);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST create supplier
    router.post('/', (req, res) => {
        try {
            console.log('POST /api/suppliers received:', req.body);
            const { name } = req.body;
            const contact = req.body.contact || null;
            const phone = req.body.phone || null;
            const email = req.body.email || null;

            if (!name) {
                console.error('Validation Error: Name is missing');
                return res.status(400).json({ error: 'El nombre es obligatorio' });
            }

            const stmt = db.prepare('INSERT INTO suppliers (name, contact, phone, email) VALUES (?, ?, ?, ?)');
            const info = stmt.run(name, contact, phone, email);
            console.log('Supplier inserted with ID:', info.lastInsertRowid);
            res.status(201).json({ id: info.lastInsertRowid, name, contact, phone, email });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // PUT update supplier
    router.put('/:id', (req, res) => {
        try {
            const { name } = req.body;
            const contact = req.body.contact || null;
            const phone = req.body.phone || null;
            const email = req.body.email || null;

            const stmt = db.prepare('UPDATE suppliers SET name = ?, contact = ?, phone = ?, email = ? WHERE id = ?');
            const info = stmt.run(name, contact, phone, email, req.params.id);
            if (info.changes > 0) res.json({ id: req.params.id, name, contact, phone, email });
            else res.status(404).json({ error: 'Supplier not found' });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // DELETE supplier
    // DELETE supplier (Check for dependencies first)
    router.delete('/:id', (req, res) => {
        try {
            const productCount = db.prepare('SELECT COUNT(*) as count FROM products WHERE supplier_id = ?').get(req.params.id).count;
            const orderCount = db.prepare('SELECT COUNT(*) as count FROM orders WHERE supplier_id = ?').get(req.params.id).count;

            if (productCount > 0 || orderCount > 0) {
                return res.status(409).json({
                    code: 'DEPENDENCIES_FOUND',
                    message: `El proveedor tiene datos asociados.`,
                    details: {
                        products: productCount,
                        orders: orderCount
                    }
                });
            }

            const stmt = db.prepare('DELETE FROM suppliers WHERE id = ?');
            const info = stmt.run(req.params.id);
            if (info.changes > 0) res.json({ message: 'Supplier deleted' });
            else res.status(404).json({ error: 'Supplier not found' });

        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST Confirm Deletion with Options
    router.post('/:id/delete-confirm', (req, res) => {
        try {
            const { deleteProducts, deleteOrders } = req.body;
            const supplierId = req.params.id;

            const transaction = db.transaction(() => {
                // 1. Handle Products
                if (deleteProducts) {
                    db.prepare('DELETE FROM products WHERE supplier_id = ?').run(supplierId);
                } else {
                    db.prepare('UPDATE products SET supplier_id = NULL WHERE supplier_id = ?').run(supplierId);
                }

                // 2. Handle Orders
                if (deleteOrders) {
                    // First delete items of those orders
                    db.prepare(`
                        DELETE FROM order_items 
                        WHERE order_id IN (SELECT id FROM orders WHERE supplier_id = ?)
                    `).run(supplierId);
                    // Then delete orders
                    db.prepare('DELETE FROM orders WHERE supplier_id = ?').run(supplierId);
                } else {
                    db.prepare('UPDATE orders SET supplier_id = NULL WHERE supplier_id = ?').run(supplierId);
                }

                // 3. Delete Supplier
                db.prepare('DELETE FROM suppliers WHERE id = ?').run(supplierId);
            });

            transaction();
            res.json({ message: 'Supplier deletion processed successfully.' });

        } catch (error) {
            console.error('Confirm Delete Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}

module.exports = createSupplierRoutes;
