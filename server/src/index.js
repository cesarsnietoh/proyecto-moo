const express = require('express');
const cors = require('cors');
const { initDB, closeDB } = require('./db');
const path = require('path');
const { initBartender } = require('./bartender');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize BarTender Directory
initBartender();

// Middleware
app.use(cors());
app.use(express.json());

// Initialize DB
const db = initDB();

// Routes Placeholder
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date() });
});

// Heartbeat & Auto-Shutdown Logic
let lastHeartbeat = Date.now();
// 20s Grace period for startup
let shutdownEnabled = false;
setTimeout(() => { shutdownEnabled = true; }, 20000);

app.post('/api/heartbeat', (req, res) => {
    lastHeartbeat = Date.now();
    res.sendStatus(200);
});

// Check for inactivity every 5 seconds
setInterval(() => {
    if (shutdownEnabled) {
        // If no heartbeat for 10 seconds, kill server
        if (Date.now() - lastHeartbeat > 10000) {
            console.log('❌ No heartbeat detected for 10s. Shutting down...');
            process.exit(0);
        }
    }
}, 5000);

const productRoutes = require('./routes/products');
const supplierRoutes = require('./routes/suppliers');
const movementRoutes = require('./routes/movements');
const categoryRoutes = require('./routes/categories');

app.use('/api/products', productRoutes(db));
app.use('/api/suppliers', supplierRoutes(db));
app.use('/api/movements', movementRoutes(db));
app.use('/api/categories', categoryRoutes(db));

const orderRoutes = require('./routes/orders');
app.use('/api/orders', orderRoutes(db));

const receptionRoutes = require('./routes/receptions');
app.set('db', db); // Make db available to reception routes
app.use('/api/receptions', receptionRoutes);

const templateRoutes = require('./routes/templates');
app.use('/api/templates', templateRoutes);

const printRoutes = require('./routes/print');
app.use('/api/print', printRoutes);


// Serve static frontend
app.use(express.static(path.join(__dirname, '../public')));
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

const startServer = async () => {
    const server = app.listen(PORT, '0.0.0.0', async () => {
        console.log(`Server running on http://localhost:${PORT}`);
        console.log(`Accepting connections from local network.`);
        console.log(`Process ID: ${process.pid}`);
        console.log(`Working Directory: ${process.cwd()}`);

        const url = `http://localhost:${PORT}`;

        try {
            // Custom Browser Launcher for "App Mode" (Standalone Window + Fresh Cache)
            const { spawn } = require('child_process');
            const fs = require('fs');

            // Define temp profile path relative to executable
            const tempProfile = path.join(process.cwd(), 'browser_profile');
            if (!fs.existsSync(tempProfile)) fs.mkdirSync(tempProfile, { recursive: true });

            // Common Windows browser paths
            const browsers = [
                { name: 'Chrome', path: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' },
                { name: 'Chrome (x86)', path: 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe' },
                { name: 'Edge', path: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' },
                { name: 'Edge (System)', path: 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe' }
            ];

            let browserLaunched = false;

            for (const browser of browsers) {
                if (fs.existsSync(browser.path)) {
                    console.log(`Launching ${browser.name} in App Mode...`);
                    // --app: No address bar, standalone window
                    // --user-data-dir: Isolated profile (fixes cache issues)
                    // --no-first-run: Skip welcome screens
                    spawn(browser.path, [
                        `--app=${url}`,
                        `--user-data-dir=${tempProfile}`,
                        '--no-first-run',
                        '--disable-sync',
                        '--window-size=1280,720'
                    ], { detached: true });
                    browserLaunched = true;
                    break;
                }
            }

            // Fallback to standard default browser if no Chrome/Edge found
            if (!browserLaunched) {
                console.log('No Chrome/Edge found. Opening default browser...');
                const { exec } = require('child_process');
                exec(`start ${url}`);
            }

        } catch (e) {
            console.log('Could not open browser automatically:', e.message);
        }
    });

    // Graceful Shutdown
    const shutdown = () => {
        console.log('\nReceived shutdown signal. cleanup...');
        server.close(() => {
            console.log('Express server closed.');
            closeDB(db);
            process.exit(0);
        });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
};

startServer();
