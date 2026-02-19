const fs = require('fs');
const path = require('path');
const { createObjectCsvWriter } = require('csv-writer');

// PORTABLE: Use relative paths based on executable location
const getBarTenderPath = () => {
    if (process.pkg) {
        // Running as packaged executable - use Bartender folder next to exe
        return path.join(path.dirname(process.execPath), 'Bartender', 'Cola');
    } else {
        // Development mode - use C:\Bartender
        return 'C:\\Bartender\\Cola';
    }
};

const TRIGGER_DIR = getBarTenderPath();

// Ensure directory exists
function initBartender() {
    if (!fs.existsSync(TRIGGER_DIR)) {
        try {
            fs.mkdirSync(TRIGGER_DIR, { recursive: true });
            console.log(`Created BarTender trigger directory at ${TRIGGER_DIR}`);
        } catch (err) {
            console.error(`Error creating BarTender trigger directory: ${err.message}`);
            console.warn('Printing functionality may fail if directory is not accessible.');
        }
    }
}

async function printProductLabel(product) {
    // Filename with timestamp to avoid collisions
    const filename = `label_${product.barcode}_${Date.now()}.csv`;
    const filePath = path.join(TRIGGER_DIR, filename);

    const csvWriter = createObjectCsvWriter({
        path: filePath,
        header: [
            { id: 'barcode', title: 'Codigo' },
            { id: 'name', title: 'NombreProducto' },
            { id: 'price', title: 'Precio' },
            { id: 'quantity', title: 'Cantidad' } // Quantity to print, usually 1 or from stock input
        ]
    });

    const records = [
        {
            barcode: product.barcode,
            name: product.name,
            price: product.price,
            quantity: product.printQuantity || 1
        }
    ];

    try {
        await csvWriter.writeRecords(records);
        console.log(`Label generated: ${filePath}`);
        return { success: true, file: filePath };
    } catch (error) {
        console.error('Error generating label:', error);
        throw error;
    }
}

module.exports = { printProductLabel, initBartender };
