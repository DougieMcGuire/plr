const express = require('express');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const { exec } = require('child_process');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3001;

// Determine if running in Electron and get correct base path
const isElectron = !!process.env.ELECTRON_APP;
const basePath = isElectron && process.resourcesPath ? 
    path.join(process.resourcesPath, 'app') : __dirname;

console.log('=== PATH DEBUGGING ===');
console.log('__dirname:', __dirname);
console.log('process.cwd():', process.cwd());
console.log('process.resourcesPath:', process.resourcesPath);
console.log('basePath:', basePath);
console.log('isElectron:', isElectron);

// Get current user's username and home directory
const username = os.userInfo().username;
const homeDir = os.homedir();

console.log('Current username:', username);
console.log('Home directory:', homeDir);

// Function to find Fortnite installation directory
function findFortniteDirectory() {
    const possiblePaths = [
        "C:\\Program Files\\Epic Games\\Fortnite",
        "D:\\Program Files\\Epic Games\\Fortnite",
        "E:\\Program Files\\Epic Games\\Fortnite",
        "F:\\Program Files\\Epic Games\\Fortnite",
        "C:\\Program Files (x86)\\Epic Games\\Fortnite",
        "D:\\Program Files (x86)\\Epic Games\\Fortnite",
        path.join(homeDir, "Epic Games", "Fortnite"),
        path.join("C:", "Epic Games", "Fortnite"),
        path.join("D:", "Epic Games", "Fortnite")
    ];

    for (const fortnitePath of possiblePaths) {
        if (fs.existsSync(fortnitePath)) {
            console.log('Found Fortnite at:', fortnitePath);
            return fortnitePath;
        }
    }
    
    console.log('Fortnite directory not found, using default');
    return "C:\\Program Files\\Epic Games\\Fortnite";
}

// Function to find Fortnite texture directory
function findFortniteTexturesPath() {
    const localAppData = path.join(homeDir, 'AppData', 'Local');
    const texturePath = path.join(localAppData, 'FortniteGame', 'Saved', 'PersistentDownloadDir', 'CMS', 'Files', 'C28FF1DE0C661DAF01E118A30B3F21B897A7A6E2');
    
    if (fs.existsSync(texturePath)) {
        console.log('Found Fortnite textures at:', texturePath);
        return texturePath;
    }
    
    // Try alternative texture folder names
    const cmsDir = path.join(localAppData, 'FortniteGame', 'Saved', 'PersistentDownloadDir', 'CMS', 'Files');
    if (fs.existsSync(cmsDir)) {
        const folders = fs.readdirSync(cmsDir);
        for (const folder of folders) {
            const folderPath = path.join(cmsDir, folder);
            if (fs.statSync(folderPath).isDirectory()) {
                console.log('Found texture folder:', folderPath);
                return folderPath;
            }
        }
    }
    
    console.log('Texture directory not found, using default');
    return texturePath;
}

// Dynamic paths that work for any user
const FORTNITE_DIR = findFortniteDirectory();
const FORTNITE_TEXTURES_PATH = findFortniteTexturesPath();
const GAME_USER_SETTINGS_PATH = path.join(homeDir, 'AppData', 'Local', 'FortniteGame', 'Saved', 'Config', 'WindowsClient', 'GameUserSettings.ini');
const BACKGROUNDS_FOLDER = path.join(basePath, 'backgrounds');
const BACKUP_FOLDER = path.join(basePath, 'bgbackup');
const CROSSHAIRS_FOLDER = path.join(basePath, 'crosshairs');
const CONFIG_FILE = path.join(basePath, 'userconfig.txt');
const OPTIMIZE_BAT = path.join(basePath, 'optimize.bat');

console.log('=== DYNAMIC PATHS ===');
console.log('FORTNITE_DIR:', FORTNITE_DIR);
console.log('FORTNITE_TEXTURES_PATH:', FORTNITE_TEXTURES_PATH);
console.log('GAME_USER_SETTINGS_PATH:', GAME_USER_SETTINGS_PATH);
console.log('BACKGROUNDS_FOLDER:', BACKGROUNDS_FOLDER);
console.log('CONFIG_FILE:', CONFIG_FILE);

// Middleware
app.use(express.static(path.join(basePath, 'public')));
app.use(express.static(basePath));
app.use(express.json());

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, BACKGROUNDS_FOLDER);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage });

const crosshairStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, CROSSHAIRS_FOLDER);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const uploadCrosshair = multer({ storage: crosshairStorage });

// Ensure directories exist
async function initDirectories() {
    try {
        await fs.ensureDir(BACKGROUNDS_FOLDER);
        await fs.ensureDir(BACKUP_FOLDER);
        await fs.ensureDir(CROSSHAIRS_FOLDER);
        console.log('✅ Directories initialized');
    } catch (error) {
        console.error('❌ Error creating directories:', error);
    }
}

// Load user config
async function loadUserConfig() {
    try {
        if (await fs.pathExists(CONFIG_FILE)) {
            const data = await fs.readFile(CONFIG_FILE, 'utf8');
            if (data.trim() === '') {
                return { 
                    selectedBackground: 'default', 
                    backupsCreated: false,
                    optimizeEnabled: true,
                    customUIEnabled: true,
                    activeCrosshair: null
                };
            }
            return JSON.parse(data);
        }
        return { 
            selectedBackground: 'default', 
            backupsCreated: false,
            optimizeEnabled: true,
            customUIEnabled: true,
            activeCrosshair: null
        };
    } catch (error) {
        console.error('Error loading config, using defaults:', error.message);
        return { 
            selectedBackground: 'default', 
            backupsCreated: false,
            optimizeEnabled: true,
            customUIEnabled: true,
            activeCrosshair: null
        };
    }
}

// Save user config
async function saveUserConfig(config) {
    try {
        await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2));
        console.log('Config saved:', config);
        return true;
    } catch (error) {
        console.error('Error saving config:', error);
        return false;
    }
}

// Read current resolution from GameUserSettings.ini
async function getCurrentResolution() {
    try {
        if (!await fs.pathExists(GAME_USER_SETTINGS_PATH)) {
            return { x: 1920, y: 1080 };
        }
        
        const content = await fs.readFile(GAME_USER_SETTINGS_PATH, 'utf8');
        const resXMatch = content.match(/ResolutionSizeX=(\d+)/);
        const resYMatch = content.match(/ResolutionSizeY=(\d+)/);
        
        const resolutionX = resXMatch ? parseInt(resXMatch[1]) : 1920;
        const resolutionY = resYMatch ? parseInt(resYMatch[1]) : 1080;
        
        return { x: resolutionX, y: resolutionY };
    } catch (error) {
        console.error('Error reading resolution:', error);
        return { x: 1920, y: 1080 };
    }
}

// Apply stretch resolution (removed FPS limit)
async function applyGameSettings(resX, resY) {
    try {
        if (!await fs.pathExists(GAME_USER_SETTINGS_PATH)) {
            throw new Error(`GameUserSettings.ini not found at ${GAME_USER_SETTINGS_PATH}`);
        }
        
        const backupPath = GAME_USER_SETTINGS_PATH + '.backup';
        if (!await fs.pathExists(backupPath)) {
            await fs.copy(GAME_USER_SETTINGS_PATH, backupPath);
        }
        
        let content = await fs.readFile(GAME_USER_SETTINGS_PATH, 'utf8');
        
        // Apply resolution
        content = content.replace(/ResolutionSizeX=\d+/g, `ResolutionSizeX=${resX}`);
        content = content.replace(/ResolutionSizeY=\d+/g, `ResolutionSizeY=${resY}`);
        content = content.replace(/LastUserConfirmedResolutionSizeX=\d+/g, `LastUserConfirmedResolutionSizeX=${resX}`);
        content = content.replace(/LastUserConfirmedResolutionSizeY=\d+/g, `LastUserConfirmedResolutionSizeY=${resY}`);
        
        // Enable fullscreen for stretched res
        const aspectRatio = resX / resY;
        if (aspectRatio < 1.7) { // If stretched (not 16:9)
            content = content.replace(/LastConfirmedFullscreenMode=\d+/g, 'LastConfirmedFullscreenMode=1');
        }
        
        await fs.writeFile(GAME_USER_SETTINGS_PATH, content, 'utf8');
        return true;
    } catch (error) {
        console.error('Error applying game settings:', error);
        throw error;
    }
}

// Find all background texture files (simplified without Sharp)
async function findBackgroundTextures() {
    try {
        if (!await fs.pathExists(FORTNITE_TEXTURES_PATH)) {
            throw new Error('Fortnite textures path not found');
        }

        const files = await fs.readdir(FORTNITE_TEXTURES_PATH);
        const textureFiles = [];

        for (const file of files) {
            const filePath = path.join(FORTNITE_TEXTURES_PATH, file);
            const stats = await fs.stat(filePath);
            
            if (stats.isFile() && file.match(/\.(jpg|jpeg|png|bmp)$/i)) {
                textureFiles.push({
                    filename: file,
                    path: filePath
                });
            }
        }

        return textureFiles;
    } catch (error) {
        console.error('Error finding texture files:', error);
        return [];
    }
}

// Create backups of original textures
async function createBackups() {
    try {
        const textureFiles = await findBackgroundTextures();
        
        if (textureFiles.length === 0) {
            throw new Error('No background texture files found');
        }

        for (const file of textureFiles) {
            const backupPath = path.join(BACKUP_FOLDER, file.filename);
            await fs.copy(file.path, backupPath);
        }

        return textureFiles.length;
    } catch (error) {
        console.error('Error creating backups:', error);
        throw error;
    }
}

// Apply background to all texture files (simplified without image processing)
async function applyBackground(imagePath) {
    try {
        const textureFiles = await findBackgroundTextures();
        
        if (textureFiles.length === 0) {
            throw new Error('No texture files found to replace');
        }

        for (const file of textureFiles) {
            // Simple file copy (without resizing for now)
            await fs.copy(imagePath, file.path);
        }

        return textureFiles.length;
    } catch (error) {
        console.error('Error applying background:', error);
        throw error;
    }
}

// Restore original textures from backup
async function restoreOriginalTextures() {
    try {
        const backupFiles = await fs.readdir(BACKUP_FOLDER);
        
        for (const file of backupFiles) {
            const backupPath = path.join(BACKUP_FOLDER, file);
            const originalPath = path.join(FORTNITE_TEXTURES_PATH, file);
            await fs.copy(backupPath, originalPath);
        }

        return backupFiles.length;
    } catch (error) {
        console.error('Error restoring textures:', error);
        throw error;
    }
}

// Apply UI customizations
async function applyUICustomizations() {
    try {
        const ASSETS_DIR = path.join(basePath, 'assets');
        const BACKUPS_DIR = path.join(basePath, 'backups', 'splash');
        
        await fs.ensureDir(ASSETS_DIR);
        await fs.ensureDir(BACKUPS_DIR);
        
        let filesChanged = 0;
        
        // Backup and replace splash
        const splashOriginal = path.join(FORTNITE_DIR, 'FortniteGame', 'Content', 'Splash', 'Splash.bmp');
        const splashBackup = path.join(BACKUPS_DIR, 'Splash_backup.bmp');
        const splashNew = path.join(ASSETS_DIR, 'splashnew.bmp');
        
        if (await fs.pathExists(splashOriginal)) {
            if (!await fs.pathExists(splashBackup)) {
                await fs.copy(splashOriginal, splashBackup);
            }
            
            if (await fs.pathExists(splashNew)) {
                await fs.copy(splashNew, splashOriginal);
                filesChanged++;
            }
        }
        
        // EAC customization
        const EAC_DIR = path.join(FORTNITE_DIR, 'FortniteGame', 'Binaries', 'Win64', 'EasyAntiCheat');
        const eacSplashOriginal = path.join(EAC_DIR, 'SplashScreen.png');
        const eacSplashBackup = path.join(BACKUPS_DIR, 'SplashScreen_backup.png');
        const eacSplashNew = path.join(ASSETS_DIR, 'splashscreennew.png');
        
        if (await fs.pathExists(eacSplashOriginal)) {
            if (!await fs.pathExists(eacSplashBackup)) {
                await fs.copy(eacSplashOriginal, eacSplashBackup);
            }
            
            if (await fs.pathExists(eacSplashNew)) {
                await fs.copy(eacSplashNew, eacSplashOriginal);
                filesChanged++;
            }
        }
        
        return filesChanged;
    } catch (error) {
        console.error('Error applying UI customizations:', error);
        throw error;
    }
}

// Routes
app.get('/', (req, res) => {
    const indexPath = path.join(basePath, 'index.html');
    console.log('Serving index.html from:', indexPath);
    console.log('File exists:', fs.existsSync(indexPath));
    res.sendFile(indexPath);
});

app.get('/api/config', async (req, res) => {
    try {
        const config = await loadUserConfig();
        res.json(config);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/backgrounds', async (req, res) => {
    try {
        const backgrounds = [{ name: 'default', displayName: 'Default Fortnite' }];
        
        if (await fs.pathExists(BACKGROUNDS_FOLDER)) {
            const files = await fs.readdir(BACKGROUNDS_FOLDER);
            for (const file of files) {
                if (file.match(/\.(jpg|jpeg|png|gif|bmp)$/i)) {
                    backgrounds.push({
                        name: file,
                        displayName: path.parse(file).name,
                        path: `/backgrounds/${file}`
                    });
                }
            }
        }
        
        res.json(backgrounds);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/upload-background', upload.single('background'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        res.json({
            success: true,
            filename: req.file.filename,
            message: 'Background uploaded successfully (manual resize to 2048x1024 recommended)'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/apply-background', async (req, res) => {
    try {
        const { backgroundName } = req.body;
        const config = await loadUserConfig();

        if (!config.backupsCreated) {
            await createBackups();
            config.backupsCreated = true;
            await saveUserConfig(config);
        }

        if (backgroundName === 'default') {
            const fileCount = await restoreOriginalTextures();
            config.selectedBackground = 'default';
            await saveUserConfig(config);
            
            res.json({
                success: true,
                message: `Restored ${fileCount} original texture files`
            });
        } else {
            const backgroundPath = path.join(BACKGROUNDS_FOLDER, backgroundName);
            
            if (!await fs.pathExists(backgroundPath)) {
                return res.status(404).json({ error: 'Background file not found' });
            }
            
            const fileCount = await applyBackground(backgroundPath);
            config.selectedBackground = backgroundName;
            await saveUserConfig(config);
            
            res.json({
                success: true,
                message: `Applied background to ${fileCount} texture files`
            });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/resolution', async (req, res) => {
    try {
        const resolution = await getCurrentResolution();
        res.json(resolution);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/apply-settings', async (req, res) => {
    try {
        const { resolution } = req.body;
        const config = await loadUserConfig();
        
        if (resolution && (!resolution.x || !resolution.y || resolution.x < 640 || resolution.y < 480)) {
            return res.status(400).json({ error: 'Invalid resolution values' });
        }
        
        if (resolution) {
            await applyGameSettings(resolution.x, resolution.y);
            
            // Save resolution to config
            config.currentResolution = { x: resolution.x, y: resolution.y };
            await saveUserConfig(config);
        }
        
        res.json({
            success: true,
            message: `Applied resolution: ${resolution.x}x${resolution.y}`
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/crosshairs', async (req, res) => {
    try {
        const crosshairs = [];
        
        if (await fs.pathExists(CROSSHAIRS_FOLDER)) {
            const files = await fs.readdir(CROSSHAIRS_FOLDER);
            for (const file of files) {
                if (file.match(/\.(png|jpg|jpeg|gif|bmp|svg)$/i)) {
                    crosshairs.push({
                        name: file,
                        displayName: path.parse(file).name,
                        path: `/crosshairs/${file}`
                    });
                }
            }
        }
        
        res.json(crosshairs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/upload-crosshair', uploadCrosshair.single('crosshair'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        res.json({
            success: true,
            filename: req.file.filename,
            message: 'Crosshair uploaded successfully'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/toggle-crosshair', async (req, res) => {
    try {
        const { crosshairName } = req.body;
        const config = await loadUserConfig();
        
        if (crosshairName && crosshairName !== 'none') {
            const crosshairPath = path.join(CROSSHAIRS_FOLDER, crosshairName);
            if (await fs.pathExists(crosshairPath)) {
                config.activeCrosshair = crosshairName;
                await saveUserConfig(config);
                
                // Kill any existing crosshair overlay
                exec('taskkill /F /IM powershell.exe /FI "WINDOWTITLE eq crosshair_overlay*" >nul 2>&1', () => {});
                
                // Start crosshair overlay with the selected image
                const overlayBat = path.join(__dirname, 'crosshair_overlay.bat');
                const overlayCommand = `start "crosshair_overlay" /MIN "${overlayBat}" "${crosshairPath}"`;
                exec(overlayCommand, (error) => {
                    if (error) {
                        console.error('Crosshair overlay error:', error);
                    } else {
                        console.log('Crosshair overlay started:', crosshairName);
                    }
                });
                
                res.json({ success: true, message: 'Crosshair overlay enabled' });
            } else {
                res.status(404).json({ error: 'Crosshair file not found' });
            }
        } else {
            // Disable crosshair overlay
            exec('taskkill /F /IM powershell.exe /FI "WINDOWTITLE eq crosshair_overlay*" >nul 2>&1', () => {});
            config.activeCrosshair = null;
            await saveUserConfig(config);
            res.json({ success: true, message: 'Crosshair overlay disabled' });
        }
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/launch-fortnite', async (req, res) => {
    try {
        const { runOptimizations = true, customUI = false } = req.body;
        
        let message = 'Launching Fortnite';
        
        // Apply UI customizations if requested
        if (customUI) {
            try {
                const filesChanged = await applyUICustomizations();
                message += ` with custom UI (${filesChanged} files modified)`;
            } catch (error) {
                message += ' (UI customization failed)';
            }
        }
        
        // Run optimizations if requested (with admin privileges)
        if (runOptimizations && await fs.pathExists(OPTIMIZE_BAT)) {
            try {
                await new Promise((resolve, reject) => {
                    // Run optimize.bat as administrator
                    const adminCommand = `powershell -Command "Start-Process cmd -ArgumentList '/c,\\"${OPTIMIZE_BAT}\\"' -Verb RunAs -Wait"`;
                    exec(adminCommand, (error, stdout, stderr) => {
                        if (error) {
                            console.error('Optimization error:', error);
                            reject(error);
                        } else {
                            console.log('Optimization completed');
                            resolve();
                        }
                    });
                });
                message += ' with optimizations';
            } catch (error) {
                console.log('Optimization failed, continuing with launch...');
                message += ' (optimization failed)';
            }
        }
        
        // Launch Fortnite using the correct Epic Games Launcher URL
        const launchCommand = 'start "Launching Fortnite" "com.epicgames.launcher://apps/fn%3A4fe75bbc5a674f4f9b356b5c90567da5%3AFortnite?action=launch&silent=true"';
        
        exec(launchCommand, (launchError) => {
            if (launchError) {
                console.error('Launch error:', launchError);
            }
        });
        
        res.json({ success: true, message: message + '...' });
    } catch (error) {
        console.error('Launch error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/save-user-config', async (req, res) => {
    try {
        const newConfig = req.body;
        await saveUserConfig(newConfig);
        res.json({ success: true, message: 'User config saved' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Serve static files
app.use('/backgrounds', express.static(BACKGROUNDS_FOLDER));
app.use('/crosshairs', express.static(CROSSHAIRS_FOLDER));

// Initialize and start server
async function startServer() {
  await initDirectories();

  return new Promise((resolve, reject) => {
    const listener = app.listen(PORT, () => {
      console.log(`🚀 Polor Client running at http://localhost:${PORT}`);
      console.log(`📁 Backgrounds folder: ${BACKGROUNDS_FOLDER}`);
      console.log(`💾 Backup folder: ${BACKUP_FOLDER}`);
      console.log(`🎮 Fortnite directory: ${FORTNITE_DIR}`);
      console.log(`⚙️ GameUserSettings path: ${GAME_USER_SETTINGS_PATH}`);
      console.log(`🔧 Running in Electron:`, !!process.env.ELECTRON_APP);

      if (!process.env.ELECTRON_APP) {
        exec(`start http://localhost:${PORT}`);
      }

      resolve(listener);
    });

    listener.on('error', reject);
  });
}

module.exports = { startServer };

startServer().catch((error) => {
    console.error('Failed to start server:', error);
});