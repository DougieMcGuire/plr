const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fetch = require('node-fetch'); // make sure to install node-fetch@2 for CommonJS

let mainWindow;
let serverProcess;

const SERVER_URL = 'http://localhost:3001';
const SERVER_START_TIMEOUT = 15000; // 15 seconds

// Spawn the server process
function startServer() {
  return new Promise((resolve, reject) => {
    const serverPath = path.join(__dirname, 'server.js');
    console.log('Starting server from:', serverPath);

    serverProcess = spawn('node', [serverPath], {
      stdio: ['ignore', 'pipe', 'pipe'], // ignore stdin, pipe stdout and stderr
      cwd: __dirname,
      env: { ...process.env, ELECTRON_APP: 'true' }
    });

    serverProcess.stdout.on('data', (data) => {
      console.log(`Server stdout: ${data.toString()}`);
    });

    serverProcess.stderr.on('data', (data) => {
      console.error(`Server stderr: ${data.toString()}`);
    });

    serverProcess.on('error', (error) => {
      console.error('Server failed to start:', error);
      reject(error);
    });

    serverProcess.on('exit', (code) => {
      console.log(`Server process exited with code: ${code}`);
      if (code !== 0) reject(new Error(`Server exited with code ${code}`));
    });

    // Wait for server to respond on SERVER_URL
    waitForServerReady(SERVER_URL, SERVER_START_TIMEOUT)
      .then(() => resolve())
      .catch((err) => reject(err));
  });
}

// Poll the server URL until it responds or timeout
async function waitForServerReady(url, timeout) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        console.log('Server is ready!');
        return;
      }
    } catch (err) {
      // server not ready yet
    }
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error('Server did not become ready in time');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 700,
    minWidth: 800,
    minHeight: 700,
    maxWidth: 1000,
    maxHeight: 800,
    resizable: true,
    maximizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    title: 'Polor Client',
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'default'
  });

  mainWindow.loadURL(SERVER_URL);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    // Remove devtools in production builds if needed
    // mainWindow.webContents.openDevTools();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Prevent navigation outside of your server URL domain
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(SERVER_URL)) {
      event.preventDefault();
    }
  });

  // Prevent new windows from opening
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

// Gracefully kill server process if running
function cleanUp() {
  if (serverProcess) {
    console.log('Killing server process...');
    serverProcess.kill();
    serverProcess = null;
  }
}

// App lifecycle
app.whenReady()
  .then(startServer)
  .then(createWindow)
  .catch(err => {
    console.error('Failed to start app:', err);
    app.quit();
  });

app.on('window-all-closed', () => {
  cleanUp();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', cleanUp);

process.on('SIGINT', () => {
  cleanUp();
  app.quit();
});

process.on('SIGTERM', () => {
  cleanUp();
  app.quit();
});

// Security: prevent new windows from web contents
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', event => event.preventDefault());
});
