'use strict';
const { app, BrowserWindow, Menu, session, shell, dialog } = require('electron');
const path = require('node:path');
const { studioOrigin, sameOrigin, permittedRequest, permittedNavigation,
  permittedClipboard, permittedOfficialPopup, permittedDownload } = require('./policy.cjs');

const TITLE = 'Standard Pro Video Studio';
function configureShell(root) {
  app.setName(TITLE);
  app.setAppUserModelId('StandardPro.VideoStudio');
  // Keep the desktop session entirely separate from Chrome/Edge and other apps.
  app.setPath('userData', path.join(root, 'desktop-shell-profile'));
  app.commandLine.appendSwitch('disable-background-networking');
  app.commandLine.appendSwitch('disable-sync');
}
function createStudioWindow(root, value) {
  const origin = studioOrigin(value);
  const ses = session.fromPartition('persist:standard-pro-studio');
  // The renderer never contacts remote websites or other local services. Update
  // checks/downloads are performed by the existing verified Node backend.
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, done) =>
    done({ cancel: !permittedRequest(details.url, origin) }));
  const win = new BrowserWindow({
    title: TITLE, icon: path.join(root, 'studio-mark.ico'),
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    backgroundColor: '#121417', show: false, autoHideMenuBar: true,
    webPreferences: {
      session: ses, contextIsolation: true, sandbox: true,
      nodeIntegration: false, nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false, webSecurity: true,
      allowRunningInsecureContent: false, webviewTag: false,
      devTools: false, spellcheck: false
    }
  });
  const contents = win.webContents;
  ses.setPermissionRequestHandler((wc, permission, callback, details) =>
    callback(wc === contents && permittedClipboard(permission, details?.requestingUrl, details?.isMainFrame, origin)));
  ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) =>
    wc === contents && permittedClipboard(permission, requestingOrigin, details?.isMainFrame, origin));
  if (typeof ses.setDevicePermissionHandler === 'function') ses.setDevicePermissionHandler(() => false);
  // Retain native editing accelerators without a permanent app/browser menu bar.
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Edit', submenu: [
    { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
    { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
  ] }]));
  win.setMenuBarVisibility(false);
  contents.on('page-title-updated', event => { event.preventDefault(); win.setTitle(TITLE); });
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.on('will-frame-navigate', event => {
    if (!permittedNavigation(event.url, origin, event.isMainFrame)) event.preventDefault();
  });
  contents.on('will-redirect', event => {
    if (!permittedNavigation(event.url, origin, event.isMainFrame)) event.preventDefault();
  });
  // Only the explicitly clicked, narrowly scoped official release link can
  // open the system browser, after confirmation. No Electron popup is created.
  let prompting = false;
  contents.setWindowOpenHandler(({ url, referrer }) => {
    if (permittedOfficialPopup(url, referrer?.url, contents.getURL(), origin) && !prompting) {
      prompting = true;
      void dialog.showMessageBox(win, { type: 'question', title: 'Open official GitHub release?',
        message: 'Open the Standard Pro Video Studio release in your normal browser?',
        detail: 'Internet is only required for updates. Studio stays open in its own desktop window.',
        buttons: ['Open GitHub', 'Cancel'], defaultId: 1, cancelId: 1
      }).then(result => { if (result.response === 0) return shell.openExternal(url); })
        .catch(() => {}).finally(() => { prompting = false; });
    }
    return { action: 'deny' };
  });
  // Native Save As for verified Studio MP4s and its own generated Blender
  // PNG/MP4 blob links; refuse all other downloads, including preview frames.
  ses.on('will-download', (event, item, wc, frame) => {
    const main = frame === contents.mainFrame;
    const initiator = typeof item.getInitiatorOrigin === 'function' ? item.getInitiatorOrigin() : frame?.url;
    if (wc !== contents || !permittedDownload({
      url: item.getURL(), chain: item.getURLChain(), filename: item.getFilename(),
      mime: item.getMimeType(), initiator, mainFrame: main
    }, origin)) {
      event.preventDefault(); return;
    }
    const filename = item.getFilename();
    item.setSaveDialogOptions({ title: 'Save Studio export',
      defaultPath: path.join(app.getPath('downloads'), filename),
      filters: [{ name: filename.endsWith('.png') ? 'PNG image' : 'MP4 video',
        extensions: [filename.endsWith('.png') ? 'png' : 'mp4'] }]
    });
  });
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.show(); });
  win.loadURL(origin);
  return win;
}
module.exports = { configureShell, createStudioWindow };
