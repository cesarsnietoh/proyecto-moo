const pngToIco = require('png-to-ico');
const fs = require('fs');
const rcedit = require('rcedit');

const ICON_PNG = 'icon.png';
const ICON_ICO = 'icon.ico';
const EXE_NAME = 'DeMoo_System_Fixed_v19.exe';

async function setIcon() {
    console.log('🎨 Starting Icon Injection...');

    if (!fs.existsSync(ICON_ICO) && fs.existsSync(ICON_PNG)) {
        try {
            const buf = await pngToIco(ICON_PNG);
            fs.writeFileSync(ICON_ICO, buf);
            console.log('✅ Icon created from PNG.');
        } catch (e) {
            console.error('Failed to create icon:', e);
        }
    }

    if (fs.existsSync(ICON_ICO) && fs.existsSync(EXE_NAME)) {
        try {
            await rcedit(EXE_NAME, {
                icon: ICON_ICO,
                'version-string': {
                    'CompanyName': 'DeMoo',
                    'FileDescription': 'Sistema de Gestión',
                    'ProductName': 'DeMoo ERP',
                    'InternalName': 'DeMoo'
                }
            });
            console.log('✅ Icon applied successfully!');
        } catch (e) {
            console.error('❌ Failed to set icon with rcedit:', e);
        }
    } else {
        console.error('❌ Missing ICO or EXE file.');
    }
}

setIcon();
