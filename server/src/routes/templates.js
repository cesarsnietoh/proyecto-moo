const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');

// PORTABLE: Use relative paths based on executable location
const getTemplatesPath = () => {
    if (process.pkg) {
        // Running as packaged executable - use Bartender folder next to exe
        return path.join(path.dirname(process.execPath), 'Bartender', 'Plantillas');
    } else {
        // Development mode - use C:\Bartender
        return 'C:\\Bartender\\Plantillas';
    }
};

const TEMPLATES_DIR = getTemplatesPath();
const MASTER_TEMPLATE = path.join(TEMPLATES_DIR, 'Master.btw');

// Ensure templates directory exists
function ensureTemplatesDir() {
    if (!fs.existsSync(TEMPLATES_DIR)) {
        fs.mkdirSync(TEMPLATES_DIR, { recursive: true });
    }
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        ensureTemplatesDir();
        cb(null, TEMPLATES_DIR);
    },
    filename: function (req, file, cb) {
        // Keep original filename or use custom name from body
        const filename = req.body.customName || file.originalname;
        cb(null, filename);
    }
});

const upload = multer({
    storage: storage,
    fileFilter: function (req, file, cb) {
        // Only accept .btw files
        if (path.extname(file.originalname).toLowerCase() === '.btw') {
            cb(null, true);
        } else {
            cb(new Error('Solo se permiten archivos .btw'));
        }
    }
});

// Ensure templates directory exists
function ensureTemplatesDir() {
    if (!fs.existsSync(TEMPLATES_DIR)) {
        try {
            fs.mkdirSync(TEMPLATES_DIR, { recursive: true });
            console.log(`Created BarTender templates directory at ${TEMPLATES_DIR}`);
        } catch (err) {
            console.error(`Error creating templates directory: ${err.message}`);
        }
    }
}

// GET /api/templates - List all .btw template files
router.get('/', (req, res) => {
    try {
        ensureTemplatesDir();

        const files = fs.readdirSync(TEMPLATES_DIR);
        const btwFiles = files.filter(file => file.endsWith('.btw') && file !== 'Master.btw');

        res.json(btwFiles);
    } catch (error) {
        console.error('Error listing templates:', error);
        res.status(500).json({ error: 'Error al listar plantillas' });
    }
});

// POST /api/templates/activate - Copy selected template to Master.btw
router.post('/activate', (req, res) => {
    try {
        const { filename } = req.body;

        if (!filename) {
            return res.status(400).json({ error: 'Nombre de plantilla requerido' });
        }

        ensureTemplatesDir();

        const sourcePath = path.join(TEMPLATES_DIR, filename);

        // Check if source template exists
        if (!fs.existsSync(sourcePath)) {
            return res.status(404).json({ error: 'Plantilla no encontrada' });
        }

        // Copy to Master.btw (overwrite if exists)
        fs.copyFileSync(sourcePath, MASTER_TEMPLATE);

        console.log(`Template activated: ${filename} -> Master.btw`);

        res.json({
            success: true,
            active: filename,
            message: `Plantilla "${filename}" activada correctamente`
        });
    } catch (error) {
        console.error('Error activating template:', error);
        res.status(500).json({ error: 'Error al activar plantilla' });
    }
});

// POST /api/templates/upload - Upload new template file
router.post('/upload', upload.single('template'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No se recibió archivo' });
        }

        console.log(`Template uploaded: ${req.file.filename}`);

        res.json({
            success: true,
            filename: req.file.filename,
            message: `Plantilla "${req.file.filename}" cargada correctamente`
        });
    } catch (error) {
        console.error('Error uploading template:', error);
        res.status(500).json({ error: 'Error al cargar plantilla' });
    }
});

// DELETE /api/templates/:filename - Delete a template
router.delete('/:filename', (req, res) => {
    try {
        const { filename } = req.params;

        // Prevent deleting Master.btw
        if (filename === 'Master.btw') {
            return res.status(400).json({ error: 'No se puede eliminar Master.btw' });
        }

        const filePath = path.join(TEMPLATES_DIR, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Plantilla no encontrada' });
        }

        fs.unlinkSync(filePath);

        console.log(`Template deleted: ${filename}`);

        res.json({
            success: true,
            message: `Plantilla "${filename}" eliminada correctamente`
        });
    } catch (error) {
        console.error('Error deleting template:', error);
        res.status(500).json({ error: 'Error al eliminar plantilla' });
    }
});

// PUT /api/templates/:filename/rename - Rename a template
router.put('/:filename/rename', (req, res) => {
    try {
        const { filename } = req.params;
        const { newName } = req.body;

        if (!newName) {
            return res.status(400).json({ error: 'Nuevo nombre requerido' });
        }

        // Ensure .btw extension
        const finalNewName = newName.endsWith('.btw') ? newName : `${newName}.btw`;

        // Prevent renaming Master.btw
        if (filename === 'Master.btw') {
            return res.status(400).json({ error: 'No se puede renombrar Master.btw' });
        }

        const oldPath = path.join(TEMPLATES_DIR, filename);
        const newPath = path.join(TEMPLATES_DIR, finalNewName);

        if (!fs.existsSync(oldPath)) {
            return res.status(404).json({ error: 'Plantilla no encontrada' });
        }

        if (fs.existsSync(newPath)) {
            return res.status(400).json({ error: 'Ya existe una plantilla con ese nombre' });
        }

        fs.renameSync(oldPath, newPath);

        console.log(`Template renamed: ${filename} -> ${finalNewName}`);

        res.json({
            success: true,
            oldName: filename,
            newName: finalNewName,
            message: `Plantilla renombrada a "${finalNewName}"`
        });
    } catch (error) {
        console.error('Error renaming template:', error);
        res.status(500).json({ error: 'Error al renombrar plantilla' });
    }
});

module.exports = router;
