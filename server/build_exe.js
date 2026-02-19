const pngToIco = require('png-to-ico');
const fs = require('fs');
const { execSync } = require('child_process');
const rcedit = require('rcedit');
const path = require('path');

// Configuration
const ICON_PNG = 'icon.png';
const ICON_ICO = 'icon.ico';
const EXE_NAME = 'DeMoo_System.exe';

async function build() {
    console.log('🚀 Starting Build Process...');

    // 1. Convert PNG to ICO
    try {
        console.log(`Converting ${ICON_PNG} to ${ICON_ICO}...`);
        const buf = await pngToIco(ICON_PNG);
        fs.writeFileSync(ICON_ICO, buf);
        console.log('✅ Icon created.');
    } catch (e) {
        console.error('Error creating icon:', e); // Proceed anyway? no, better fail
        // If png doesn't exist, we might skip icon
        if (!fs.existsSync(ICON_PNG)) {
            console.warn('⚠️ icon.png not found, skipping icon generation.');
        }
    }

    // 2. Run pkg
    console.log('📦 Packaging application...');
    try {
        // We use --public to ensure assets are bundled if needed, but here we assume pkg config is correct in package.json
        execSync(`npx --yes pkg . --output ${EXE_NAME}`, { stdio: 'inherit' });
        console.log('✅ EXE generated.');
    } catch (e) {
        console.error('PKG Failed:', e);
        process.exit(1);
    }

    // 3. Set Icon with rcedit
    if (fs.existsSync(ICON_ICO) && fs.existsSync(EXE_NAME)) {
        console.log('🎨 Applying icon to EXE...');
        try {
            await rcedit(EXE_NAME, {
                icon: ICON_ICO,
                'requested-execution-level': 'asInvoker',
                'application-manifest': undefined,
                'version-string': {
                    'CompanyName': 'DeMoo',
                    'FileDescription': 'Sistema de Gestión DeMoo',
                    'ProductName': 'DeMoo ERP',
                    'InternalName': 'DeMoo'
                }
            });
            console.log('✅ Icon applied successfully.');

            // Hide console window
            console.log('🔇 Hiding console window...');
            await rcedit(EXE_NAME, {
                'subsystem': 'windows'
            });
            console.log('✅ Console window hidden.');
        } catch (e) {
            console.error('Failed to set icon:', e);
        }
    }

    console.log('🎉 Build Complete: ' + EXE_NAME);
}

build();
