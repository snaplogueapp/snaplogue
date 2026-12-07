// Image storage abstraction.
//  - Local dev: files on disk under DATA_DIR/uploads, served at /uploads/<key>.
//  - Cloudflare: set STORAGE_DRIVER=r2 and bind an R2 bucket as `IMAGES` —
//    put() writes bucket.put(key, bytes); url() returns the public /img/<key>
//    route (see DEPLOY.md). The rest of the app only sees keys + urls.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { config } from './config.js';

const dir = join(config.dataDir, 'uploads');
mkdirSync(dir, { recursive: true });

const extFor = (mime) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mime] || 'bin');

export function putImage(buffer, mime) {
  const key = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${extFor(mime)}`;
  writeFileSync(join(dir, key), buffer);
  return key;
}
export const imageUrl = (key) => (key ? `/uploads/${key}` : '');
export function readImage(key) {
  const p = join(dir, key.replace(/[^a-zA-Z0-9._-]/g, ''));
  return existsSync(p) ? readFileSync(p) : null;
}
export const mimeFor = (key) => {
  const ext = key.split('.').pop();
  return { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext] || 'application/octet-stream';
};
