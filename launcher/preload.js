// Sichere Brücke zwischen Oberfläche und Hauptprozess (kein direkter Node-Zugriff im Fenster)
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (cb) => {
  const fn = (_e, data) => cb(data);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('mango', {
  win: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
    onState: on('window:state'),
  },
  getState: () => ipcRenderer.invoke('state:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  pickFile: (kind) => ipcRenderer.invoke('dialog:pickFile', kind),
  profiles: {
    create: (p) => ipcRenderer.invoke('profiles:create', p),
    update: (p) => ipcRenderer.invoke('profiles:update', p),
    remove: (id) => ipcRenderer.invoke('profiles:delete', id),
    select: (id) => ipcRenderer.invoke('profiles:select', id),
    pickImage: (id) => ipcRenderer.invoke('profiles:pickImage', id),
    clearImage: (id) => ipcRenderer.invoke('profiles:clearImage', id),
    duplicate: (id) => ipcRenderer.invoke('profiles:duplicate', id),
    openFolder: (id) => ipcRenderer.invoke('profiles:openFolder', id),
  },
  versions: () => ipcRenderer.invoke('versions:list'),
  content: {
    list: (pid) => ipcRenderer.invoke('content:list', pid),
    toggle: (pid, type, file) => ipcRenderer.invoke('content:toggle', { pid, type, file }),
    remove: (pid, type, file) => ipcRenderer.invoke('content:remove', { pid, type, file }),
    openFolder: (pid, type) => ipcRenderer.invoke('content:openFolder', { pid, type }),
    addFiles: (pid, type) => ipcRenderer.invoke('content:addFiles', { pid, type }),
    installedMap: () => ipcRenderer.invoke('content:installedMap'),
    search: (q) => ipcRenderer.invoke('content:search', q),
    install: (item) => ipcRenderer.invoke('content:install', item),
    openPage: (url) => ipcRenderer.invoke('content:openPage', url),
    onStep: on('content:step'),
  },
  account: {
    offline: (name) => ipcRenderer.invoke('account:offline', name),
    msStart: () => ipcRenderer.invoke('account:msStart'),
    msCancel: () => ipcRenderer.invoke('account:msCancel'),
    openLink: (u) => ipcRenderer.invoke('account:openLink', u),
    logout: () => ipcRenderer.invoke('account:logout'),
    onDone: on('auth:done'),
    onError: on('auth:error'),
  },
  game: {
    launch: () => ipcRenderer.invoke('game:launch'),
    stop: () => ipcRenderer.invoke('game:stop'),
    onProgress: on('game:progress'),
    onLog: on('game:log'),
    onState: on('game:state'),
  },
});
