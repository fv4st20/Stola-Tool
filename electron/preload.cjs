const { contextBridge, ipcRenderer } = require('electron');

function inferFiltersFromName(fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.csv')) {
    return [{ name: 'Arkusz CSV (.csv)', extensions: ['csv'] }];
  }
  if (lower.endsWith('.json')) {
    return [{ name: 'Projekt StolarzCAD (.json)', extensions: ['json'] }];
  }
  if (lower.endsWith('.png')) {
    return [{ name: 'Obraz PNG (.png)', extensions: ['png'] }];
  }
  return [{ name: 'Arkusz Excel (.xlsx)', extensions: ['xlsx'] }];
}

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,

  saveBinaryFile: (optionsOrDefaultName, maybeData, maybeFilters) => {
    if (typeof optionsOrDefaultName === 'string') {
      return ipcRenderer.invoke('stolarz:saveBinaryFile', {
        defaultPath: optionsOrDefaultName,
        data: maybeData,
        filters: maybeFilters || inferFiltersFromName(optionsOrDefaultName),
      });
    }
    return ipcRenderer.invoke('stolarz:saveBinaryFile', optionsOrDefaultName || {});
  },

  openBinaryFile: (options) => {
    return ipcRenderer.invoke('stolarz:openBinaryFile', options || {});
  },

  saveTextFile: (optionsOrDefaultName, maybeContent, maybeFilters) => {
    if (typeof optionsOrDefaultName === 'string') {
      return ipcRenderer.invoke('stolarz:saveTextFile', {
        defaultPath: optionsOrDefaultName,
        content: maybeContent,
        filters: maybeFilters || inferFiltersFromName(optionsOrDefaultName),
      });
    }
    return ipcRenderer.invoke('stolarz:saveTextFile', optionsOrDefaultName || {});
  },

  openTextFile: (options) => {
    return ipcRenderer.invoke('stolarz:openTextFile', options || {});
  },
});
