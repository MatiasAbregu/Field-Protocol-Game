const { app, BrowserWindow, dialog, Menu, ipcMain, shell } = require('electron');
const { execSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { pathToFileURL } = require('url');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const PREFERRED_LOCAL_PORT = 47832;
let mainWindow = null;

function ensureUserEnvFile() {
  const userDataDir = app.getPath('userData');
  const envPath = path.join(userDataDir, '.env');
  if (!fs.existsSync(envPath)) {
    try {
      fs.mkdirSync(userDataDir, { recursive: true });
      fs.writeFileSync(
        envPath,
        '# Pegá acá tu clave de Google Gemini para usar el laboratorio en escritorio:\nGEMINI_API_KEY="MY_GEMINI_API_KEY"\n',
        'utf8',
      );
    } catch {
      // Ignore write failures
    }
  }
  return envPath;
}

function loadEnvFileIntoProcess(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      let val = line.slice(eqIndex + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key] || process.env[key] === 'MY_GEMINI_API_KEY') {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore malformed .env files
  }
}

function getAvailablePort(preferredPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      const fallbackServer = net.createServer();
      fallbackServer.unref();
      fallbackServer.listen(0, '127.0.0.1', () => {
        const address = fallbackServer.address();
        const port = typeof address === 'object' && address ? address.port : 47833;
        fallbackServer.close(() => resolve(port));
      });
    });
    server.listen(preferredPort, '127.0.0.1', () => {
      server.close(() => resolve(preferredPort));
    });
  });
}

function waitForHealth(url, timeoutMs = 15000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      http
        .get(`${url}/api/health`, (res) => {
          res.resume();
          if (res.statusCode === 200) {
            resolve();
          } else if (Date.now() - startedAt > timeoutMs) {
            reject(new Error('El servidor interno tardó demasiado en responder.'));
          } else {
            setTimeout(attempt, 180);
          }
        })
        .on('error', () => {
          if (Date.now() - startedAt > timeoutMs) {
            reject(new Error('No se pudo iniciar el servidor local de Field Protocol // 8.'));
          } else {
            setTimeout(attempt, 180);
          }
        });
    };
    attempt();
  });
}

function getLatestMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch {
    return 0;
  }
  if (!stat.isDirectory()) return stat.mtimeMs;

  let newest = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'dist' || entry === 'dist-server' || entry === 'release') {
      continue;
    }
    const childMtime = getLatestMtimeMs(path.join(targetPath, entry));
    if (childMtime > newest) newest = childMtime;
  }
  return newest;
}

function ensureDesktopBundleFresh(appRoot) {
  if (app.isPackaged) return;

  const distIndex = path.join(appRoot, 'dist', 'index.html');
  const serverOut = path.join(appRoot, 'dist-server', 'server.mjs');
  const hasVite = fs.existsSync(path.join(appRoot, 'node_modules', 'vite'));
  if (!hasVite) {
    throw new Error(
      'Faltan dependencias en node_modules. Ejecutá "npm install" en la carpeta del proyecto antes de abrir Electron.'
    );
  }

  const newestSource = Math.max(
    getLatestMtimeMs(path.join(appRoot, 'src')),
    getLatestMtimeMs(path.join(appRoot, 'server.ts')),
    getLatestMtimeMs(path.join(appRoot, 'index.html')),
    getLatestMtimeMs(path.join(appRoot, 'package.json')),
    getLatestMtimeMs(path.join(appRoot, 'vite.config.ts'))
  );

  const bundleMissing = !fs.existsSync(distIndex) || !fs.existsSync(serverOut);
  const oldestBundle = bundleMissing
    ? 0
    : Math.min(fs.statSync(distIndex).mtimeMs, fs.statSync(serverOut).mtimeMs);

  if (bundleMissing || newestSource > oldestBundle) {
    try {
      execSync('npm run desktop:prepare', {
        cwd: appRoot,
        stdio: 'inherit',
        shell: true,
      });
    } catch {
      throw new Error(
        'No se pudieron recompilar los cambios recientes. Ejecutá "npm install && npm run desktop:prepare" en la terminal.'
      );
    }
  }
}

async function startEmbeddedBackend() {
  const appRoot = path.resolve(__dirname, '..');
  ensureDesktopBundleFresh(appRoot);

  const envPath = ensureUserEnvFile();
  loadEnvFileIntoProcess(envPath);
  loadEnvFileIntoProcess(path.join(appRoot, '.env'));

  const port = await getAvailablePort(PREFERRED_LOCAL_PORT);
  const distDir = path.join(appRoot, 'dist');
  const serverModulePath = path.join(appRoot, 'dist-server', 'server.mjs');

  if (!fs.existsSync(serverModulePath) || !fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(
      'Faltan los archivos compilados (dist/ y dist-server/server.mjs). Ejecutá "npm run desktop:prepare" antes de abrir Electron.'
    );
  }

  process.env.NODE_ENV = 'production';
  process.env.HOST = '127.0.0.1';
  process.env.PORT = String(port);
  process.env.FP_DIST_DIR = distDir;
  process.env.FP_DESKTOP = '1';

  await import(pathToFileURL(serverModulePath).href);
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForHealth(baseUrl);
  return baseUrl;
}

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop:update-status', payload);
  }
}

function setupAutoUpdater() {
  if (!autoUpdater) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'available',
      version: info?.version || '',
      message: `Nueva versión v${info?.version || ''} disponible.`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({
      state: 'not-available',
      message: 'Tenés la última versión instalada.',
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: progress?.percent ?? 0,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'downloaded',
      version: info?.version || '',
      message: 'Actualización descargada y lista para instalar.',
    });
  });

  autoUpdater.on('error', () => {
    sendUpdateStatus({
      state: 'error',
      message: 'No se pudo conectar con el servidor de actualizaciones.',
    });
  });
}

function setupApplicationMenu(envPath) {
  const template = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Abrir carpeta de configuración (.env)',
          click: () => {
            shell.showItemInFolder(envPath);
          },
        },
        {
          label: 'Buscar actualizaciones',
          click: () => {
            if (autoUpdater && app.isPackaged) {
              autoUpdater.checkForUpdates().catch(() => {});
            } else {
              sendUpdateStatus({
                state: 'not-available',
                message: 'Las actualizaciones automáticas se activan en la versión empaquetada.',
              });
            }
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Salir' },
      ],
    },
    {
      label: 'Edición',
      submenu: [
        { role: 'undo', label: 'Deshacer' },
        { role: 'redo', label: 'Rehacer' },
        { type: 'separator' },
        { role: 'cut', label: 'Cortar' },
        { role: 'copy', label: 'Copiar' },
        { role: 'paste', label: 'Pegar' },
        { role: 'selectAll', label: 'Seleccionar todo' },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        { role: 'reload', label: 'Recargar' },
        { role: 'togglefullscreen', label: 'Pantalla completa' },
        { type: 'separator' },
        { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const envPath = ensureUserEnvFile();
  setupApplicationMenu(envPath);

  const devStartUrl = process.env.ELECTRON_START_URL;
  const targetUrl = devStartUrl ? devStartUrl : await startEmbeddedBackend();

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#070b10',
    title: 'Field Protocol // 8',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(targetUrl);

  if (app.isPackaged && autoUpdater) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 4000);
  }
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    setupAutoUpdater();

    ipcMain.handle('desktop:get-version', () => app.getVersion());
    ipcMain.handle('desktop:open-config-folder', () => {
      const envPath = ensureUserEnvFile();
      shell.showItemInFolder(envPath);
    });
    ipcMain.handle('desktop:check-updates', async () => {
      if (!autoUpdater) {
        sendUpdateStatus({
          state: 'error',
          message: 'El módulo electron-updater no está instalado en este entorno.',
        });
        return;
      }
      if (!app.isPackaged) {
        sendUpdateStatus({
          state: 'not-available',
          message: 'Las actualizaciones automáticas solo funcionan en la app instalada.',
        });
        return;
      }
      await autoUpdater.checkForUpdates();
    });
    ipcMain.handle('desktop:download-update', async () => {
      if (autoUpdater && app.isPackaged) {
        await autoUpdater.downloadUpdate();
      }
    });
    ipcMain.handle('desktop:install-update', () => {
      if (autoUpdater && app.isPackaged) {
        autoUpdater.quitAndInstall();
      }
    });

    try {
      await createWindow();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      dialog.showErrorBox('Error al iniciar Field Protocol // 8', msg);
      app.quit();
      return;
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow().catch(() => {});
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
