import type { IncomingMessage } from 'node:http';

export function isLocalStudioRequest(req: Pick<IncomingMessage,'headers'|'method'|'socket'>): boolean {
  const port = req.socket.localPort;
  const host = req.headers.host?.toLowerCase();
  if (!port || !host || !['127.0.0.1:'+port, 'localhost:'+port].includes(host)) return false;
  if (!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) return false;
  if (req.headers.origin !== undefined && req.headers.origin !== 'http://'+host) return false;
  const site = req.headers['sec-fetch-site'];
  if (site !== undefined && site !== 'same-origin' && site !== 'none') return false;
  if (!['GET','HEAD'].includes(req.method ?? '')) {
    if (req.headers['x-standard-pro-studio'] !== '1') return false;
  }
  return true;
}
export const validOutputFilename = (name: string) => /^[a-z0-9][a-z0-9-]{0,180}\.mp4$/i.test(name);
export function validStudioPort(value: string | undefined): number {
  const n = Number(value ?? 3000);
  if (!Number.isInteger(n) || n < 1024 || n > 65535) throw new Error('Invalid Studio port.');
  return n;
}
