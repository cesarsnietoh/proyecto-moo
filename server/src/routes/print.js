const express = require('express');
const router = express.Router();
const { printProductLabel } = require('../bartender');

// POST /api/print/single - Print a single product label
router.post('/single', async (req, res) => {
    try {
        const db = req.app.get('db');
        const { sku, quantity } = req.body;

        if (!sku) {
            return res.status(400).json({ error: 'SKU requerido' });
        }

        // Find product by SKU or barcode
        const product = db.prepare(`
            SELECT * FROM products 
            WHERE sku = ? OR barcode = ?
        `).get(sku, sku);

        if (!product) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }

        // Prepare product data for printing
        const printData = {
            barcode: product.barcode || product.sku,
            name: product.name,
            price: product.price,
            printQuantity: quantity || 1
        };

        // Generate CSV trigger file
        const result = await printProductLabel(printData);

        console.log(`Print triggered for SKU: ${sku}, Quantity: ${quantity || 1}`);

        res.json({
            success: true,
            product: {
                sku: product.sku,
                name: product.name,
                price: product.price,
                barcode: product.barcode
            },
            quantity: quantity || 1,
            file: result.file
        });
    } catch (error) {
        console.error('Error printing label:', error);
        res.status(500).json({ error: 'Error al imprimir etiqueta' });
    }
});

module.exports = router;
