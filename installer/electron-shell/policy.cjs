'use strict';
const path = require('node:path');

function studioOrigin(value) {
  if (typeof value !== 'string' || !/^http:\/\/127\.0\.0\.1:\d{1,5}\/?$/.test(value))
    throw new Error('Studio requires its local loopback address.');
  const url = new URL(value);
  if (!url.port || Number(url.port) < 1024 || Number(url.port) > 65535)
    throw new Error('Studio requires an isolated local port.');
  return url.origin;
}
function sameOrigin(value, origin) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' && !url.username && !url.password && url.origin === origin;
  } catch { return false; }
}
function permittedRequest(value, origin) {
  try {
    const url = new URL(value);
    return sameOrigin(value, origin) || url.protocol === 'data:' ||
      url.protocol === 'blob:' && (url.origin === origin || value.startsWith('blob:null/')) ||
      value === 'about:blank' || value === 'about:srcdoc';
  } catch { return false; }
}
function permittedNavigation(value, origin, mainFrame) {
  if (sameOrigin(value, origin)) return true;
  return !mainFrame && (value === 'about:srcdoc' || value === 'about:blank');
}
function permittedClipboard(permission, requestingUrl, mainFrame, origin) {
  return mainFrame === true && sameOrigin(requestingUrl, origin) &&
    (permission === 'clipboard-read' || permission === 'clipboard-sanitized-write');
}
function officialUpdateLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'github.com' &&
      !url.port && !url.username && !url.password && !url.search && !url.hash &&
      /^\/Techiboy1\/STANDARD-PRO-VIDEO-STUDIO\/releases\/tag\/v?\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(url.pathname);
  } catch { return false; }
}
function permittedOfficialPopup(url, referrer, topUrl, origin) {
  return officialUpdateLink(url) && sameOrigin(topUrl, origin) &&
    (!referrer || sameOrigin(referrer, origin));
}
function safeFilename(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 220 &&
    path.win32.basename(name) === name && path.posix.basename(name) === name &&
    !/[<>:"\/\\|?*\x00-\x1f]/.test(name) && !/[ .]$/.test(name) &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name);
}
function permittedDownload({ url, chain, filename, mime, initiator, mainFrame }, origin) {
  if (!safeFilename(filename) || mainFrame !== true || !sameOrigin(initiator, origin)) return false;
  let parsed;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.protocol === 'blob:') {
    if (parsed.origin !== origin || chain.some(value => value !== url)) return false;
    return (filename === 'blender-shot.png' && mime === 'image/png') ||
      (filename === 'blender-shot.mp4' && mime === 'video/mp4');
  }
  if (!chain.length || chain.some(value => !sameOrigin(value, origin)) || !sameOrigin(url, origin)) return false;
  if (!/^\/output\/[^/]+$/.test(parsed.pathname) || (parsed.search && parsed.search !== '?download=1') || parsed.hash) return false;
  try {
    const requested = decodeURIComponent(parsed.pathname.slice('/output/'.length));
    return requested === filename && /\.mp4$/i.test(filename) &&
      (mime === 'video/mp4' || mime === 'application/octet-stream' || mime === '');
  } catch { return false; }
}

module.exports = { studioOrigin, sameOrigin, permittedRequest, permittedNavigation,
  permittedClipboard, officialUpdateLink, permittedOfficialPopup, permittedDownload };
