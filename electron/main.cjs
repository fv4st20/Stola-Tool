const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs/promises');

function normalizeUint8Array(input) {
  if (!input) return Buffer.alloc(0);
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof Uint8Array) return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer) return Buffer.from(input);
  if (Array.isArray(input)) return Buffer.from(input);
  if (typeof input === 'string') return Buffer.from(input, 'base64');
  return Buffer.alloc(0);
}

function registerIpcHandlers() {
  ipcMain.handle('stolarz:saveBinaryFile', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const defaultPath = payload?.defaultPath || payload?.defaultName || 'Zamowienie_StolarzCAD.xlsx';
    const filters = payload?.filters || [
      { name: 'Arkusz Excel (.xlsx)', extensions: ['xlsx'] },
      { name: 'Arkusz CSV (.csv)', extensions: ['csv'] },
      { name: 'Wszystkie pliki', extensions: ['*'] },
    ];

    const result = await dialog.showSaveDialog(win, {
      title: payload?.title || 'Zapisz plik zamówienia',
      defaultPath,
      filters,
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true, saved: false };
    }

    const buffer = normalizeUint8Array(payload?.data);
    await fs.writeFile(result.filePath, buffer);
    return { canceled: false, saved: true, filePath: result.filePath };
  });

  ipcMain.handle('stolarz:openBinaryFile', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const filters = payload?.filters || [
      { name: 'Arkusze Excel i CSV', extensions: ['xlsx', 'csv', 'tsv'] },
      { name: 'Wszystkie pliki', extensions: ['*'] },
    ];

    const result = await dialog.showOpenDialog(win, {
      title: payload?.title || 'Wczytaj plik Excel / CSV',
      properties: ['openFile'],
      filters,
    });

    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const buf = await fs.readFile(filePath);
    const uint8 = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    return {
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      data: uint8,
      buffer: uint8,
    };
  });

  ipcMain.handle('stolarz:saveTextFile', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const defaultPath = payload?.defaultPath || payload?.defaultName || 'Projekt_StolarzCAD.json';
    const filters = payload?.filters || [
      { name: 'Projekt StolarzCAD (.json)', extensions: ['json'] },
      { name: 'Arkusz CSV (.csv)', extensions: ['csv'] },
      { name: 'Wszystkie pliki', extensions: ['*'] },
    ];

    const result = await dialog.showSaveDialog(win, {
      title: payload?.title || 'Zapisz plik',
      defaultPath,
      filters,
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true, saved: false };
    }

    const text = typeof payload?.content === 'string' ? payload.content : String(payload?.text ?? '');
    await fs.writeFile(result.filePath, text, 'utf-8');
    return { canceled: false, saved: true, filePath: result.filePath };
  });

  ipcMain.handle('stolarz:openTextFile', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const filters = payload?.filters || [
      { name: 'Projekt StolarzCAD (.json)', extensions: ['json'] },
      { name: 'Wszystkie pliki', extensions: ['*'] },
    ];

    const result = await dialog.showOpenDialog(win, {
      title: payload?.title || 'Otwórz projekt StolarzCAD',
      properties: ['openFile'],
      filters,
    });

    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const content = await fs.readFile(filePath, 'utf-8');
    return {
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      content,
      text: content,
    };
  });
}

function resolveScreenshotTarget() {
  if (process.env.STOLARZ_SCREENSHOT_PATH) {
    return process.env.STOLARZ_SCREENSHOT_PATH;
  }
  const arg = process.argv.find((a) => typeof a === 'string' && a.startsWith('--screenshot='));
  if (arg) {
    return arg.slice('--screenshot='.length);
  }
  return null;
}

function createMainWindow() {
  const screenshotTarget = resolveScreenshotTarget();

  const mainWindow = new BrowserWindow({
    width: 1520,
    height: 940,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#090A0D',
    autoHideMenuBar: true,
    show: true,
    paintWhenInitiallyHidden: true,
    title: 'StolarzCAD 3D — Wymiarowanie Kuchni, Szaf Wnękowych i Poddaszy',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (screenshotTarget) {
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          if (process.env.STOLARZ_PRESET_ID) {
            await mainWindow.webContents.executeJavaScript(
              `window.__stolarzLoadPreset && window.__stolarzLoadPreset(${JSON.stringify(process.env.STOLARZ_PRESET_ID)});`
            );
            await new Promise((r) => setTimeout(r, 900));
          }
          const image = await mainWindow.webContents.capturePage();
          await fs.mkdir(path.dirname(screenshotTarget), { recursive: true });
          await fs.writeFile(screenshotTarget, image.toPNG());
        } catch (err) {
          console.error('Screenshot error:', err);
        } finally {
          app.quit();
        }
      }, 2600);
    });
  }

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
