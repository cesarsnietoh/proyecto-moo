const express = require('express');

function createCategoriesRoutes(db) {
    const router = express.Router();

    // GET all categories
    router.get('/', (req, res) => {
        try {
            const stmt = db.prepare('SELECT * FROM categories ORDER BY name');
            const categories = stmt.all();
            res.json(categories);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // POST create category
    router.post('/', (req, res) => {
        try {
            const { name, parent_id } = req.body;
            if (!name) return res.status(400).json({ error: 'Name required' });

            const stmt = db.prepare('INSERT INTO categories (name, parent_id) VALUES (?, ?)');
            const info = stmt.run(name, parent_id || null);
            res.status(201).json({ id: info.lastInsertRowid, name, parent_id });
        } catch (error) {
            if (error.message.includes('UNIQUE')) {
                return res.status(409).json({ error: 'Category already exists' });
            }
            res.status(400).json({ error: error.message });
        }
    });

    // DELETE category
    router.delete('/:id', (req, res) => {
        try {
            const stmt = db.prepare('DELETE FROM categories WHERE id = ?');
            const info = stmt.run(req.params.id);
            if (info.changes > 0) res.json({ message: 'Category deleted' });
            else res.status(404).json({ error: 'Category not found' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}

module.exports = createCategoriesRoutes;
