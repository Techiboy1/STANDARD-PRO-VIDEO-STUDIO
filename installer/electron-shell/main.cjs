'use strict';
const { app, dialog } = require('electron');
const path = require('node:path');
const { studioOrigin } = require('./policy.cjs');
const { configureShell, createStudioWindow } = require('./shell.cjs');
const root = path.resolve(__dirname, '..', '..');
const args = process.argv.filter(value => value.startsWith('--studio-url='));
try {
  if (args.length !== 1) throw new Error('Open Studio from its installed shortcut.');
  const origin = studioOrigin(args[0].slice('--studio-url='.length));
  configureShell(root);
  app.whenReady().then(() => {
    createStudioWindow(root, origin);
  }).catch(error => {
    dialog.showErrorBox('Standard Pro Video Studio', String(error.message || error));
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
} catch (error) {
  dialog.showErrorBox('Standard Pro Video Studio', String(error.message || error));
  app.quit();
}
