const express = require('express');

function createMovementRoutes(db) {
    const router = express.Router();

    // GET movements for a product
    router.get('/:productId', (req, res) => {
        try {
            const stmt = db.prepare('SELECT * FROM movements WHERE product_id = ? ORDER BY date DESC');
            const movements = stmt.all(req.params.productId);
            res.json(movements);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST create movement (Adjustment)
    router.post('/', (req, res) => {
        const { product_id, type, quantity, date, reason } = req.body;

        // Transaction to ensure movement and stock update happen together
        const transaction = db.transaction(() => {
            // 1. Record Movement
            const insert = db.prepare('INSERT INTO movements (product_id, type, quantity, date) VALUES (?, ?, ?, ?)');
            const actualDate = date || new Date().toISOString();
            insert.run(product_id, type, quantity, actualDate);

            // 2. Update Product Stock
            let updateSql = '';
            if (type === 'IN') {
                updateSql = 'UPDATE products SET stock = stock + ? WHERE id = ?';
            } else if (type === 'OUT') {
                updateSql = 'UPDATE products SET stock = stock - ? WHERE id = ?';
            } else if (type === 'ADJUSTMENT') {
                // For simple adjustment, we might calculate delta, but for now let's assume IN/OUT logic covers it
                // Or if type is SET, we infer diff. Let's stick to IN/OUT for explicit "Entradas/Salidas"
            }

            if (updateSql) {
                db.prepare(updateSql).run(quantity, product_id);
            }
        });

        try {
            transaction();
            res.status(201).json({ message: 'Movement recorded' });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    return router;
}

module.exports = createMovementRoutes;
