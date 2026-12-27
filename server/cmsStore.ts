import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Strictly confined server-side storage for Website CMS & Media assets (gitignored).
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const CMS_STORE_PATH = path.resolve(DATA_DIR, 'cms-store.json');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');

export const MAX_MEDIA_BYTES = 4 * 1024 * 1024; // 4 MB per asset
export const ALLOWED_MEDIA_MIME_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
};

export interface CmsMediaAssetRecord {
  id: string;
  name: string;
  category: 'Image' | 'Banner' | 'Logo' | 'Document';
  mimeType: string;
  sizeBytes: number;
  filename: string;
  dataUrl: string; // Public API URL e.g. /api/cms/media/<filename>
  uploadedAt: string;
  altText: string;
}

export interface CmsRevisionRecord {
  id: string;
  pageId: string;
  pageLabel: string;
  action: 'Saved Draft' | 'Published' | 'Restored';
  summary: string;
  author: string;
  timestamp: string;
  snapshot: Record<string, any>;
  previousPublishedSnapshot?: Record<string, any> | null;
}

export interface CmsStoreData {
  seeded: boolean;
  published: Record<string, any> | null;
  draft: Record<string, any> | null;
  pageMeta: Record<string, any>;
  mediaLibrary: CmsMediaAssetRecord[];
  revisions: CmsRevisionRecord[];
  adminProfile: {
    name: string;
    roleTitle: string;
    email: string;
    lastLoginAt: string;
  } | null;
}

const DEFAULT_CMS_STORE: CmsStoreData = {
  seeded: false,
  published: null,
  draft: null,
  pageMeta: {},
  mediaLibrary: [],
  revisions: [],
  adminProfile: null,
};

function ensureDirectories(): void {
  if (!CMS_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('CMS store path escapes allowed data directory.');
  }
  if (!MEDIA_DIR.startsWith(DATA_DIR + path.sep)) {
    throw new Error('CMS media directory escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

export function loadCmsStore(): CmsStoreData {
  ensureDirectories();
  if (!fs.existsSync(CMS_STORE_PATH)) {
    return structuredClone(DEFAULT_CMS_STORE);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CMS_STORE_PATH, 'utf8')) as Partial<CmsStoreData>;
    return {
      seeded: Boolean(parsed.seeded && parsed.published && parsed.draft),
      published: parsed.published && typeof parsed.published === 'object' ? parsed.published : null,
      draft: parsed.draft && typeof parsed.draft === 'object' ? parsed.draft : null,
      pageMeta: parsed.pageMeta && typeof parsed.pageMeta === 'object' ? parsed.pageMeta : {},
      mediaLibrary: Array.isArray(parsed.mediaLibrary) ? parsed.mediaLibrary : [],
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
      adminProfile: parsed.adminProfile || null,
    };
  } catch {
    return structuredClone(DEFAULT_CMS_STORE);
  }
}

export function saveCmsStore(data: CmsStoreData): void {
  ensureDirectories();
  const tmpPath = path.resolve(DATA_DIR, `cms-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp CMS store path escapes allowed data directory.');
  }
  if (data.revisions.length > 40) {
    data.revisions = data.revisions.slice(0, 40);
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, CMS_STORE_PATH);
}

export function resolveSafeMediaPath(filename: string): string | null {
  const safeName = path.basename(filename);
  if (!safeName || safeName !== filename || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return null;
  }
  const fullPath = path.resolve(MEDIA_DIR, safeName);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) {
    return null;
  }
  return fullPath;
}

export function writeMediaDataUrlToDisk(dataUrl: string, mimeHint?: string): {
  filename: string;
  mimeType: string;
  sizeBytes: number;
} {
  ensureDirectories();
  const match = /^data:([a-zA-Z0-9+/.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid file upload format. Expected a base64-encoded image or PDF.');
  }
  const declaredMime = match[1].toLowerCase();
  const mimeType = ALLOWED_MEDIA_MIME_TYPES[declaredMime]
    ? declaredMime
    : mimeHint && ALLOWED_MEDIA_MIME_TYPES[mimeHint.toLowerCase()]
    ? mimeHint.toLowerCase()
    : '';
  if (!mimeType) {
    throw new Error('Unsupported file type. Allowed formats: PNG, JPEG, WebP, GIF, SVG, and PDF.');
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (buffer.length > MAX_MEDIA_BYTES) {
    throw new Error('File exceeds the 4 MB server upload limit.');
  }

  const ext = ALLOWED_MEDIA_MIME_TYPES[mimeType];
  const filename = `asset-${crypto.randomUUID()}${ext}`;
  const safePath = resolveSafeMediaPath(filename);
  if (!safePath) {
    throw new Error('Could not resolve safe storage path.');
  }
  fs.writeFileSync(safePath, buffer);
  return { filename, mimeType, sizeBytes: buffer.length };
}

export function removeMediaFileFromDisk(filename: string): void {
  const safePath = resolveSafeMediaPath(filename);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Non-fatal cleanup error
    }
  }
}

export function nowDisplayTimestamp(): string {
  return new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function replaceUrlReferences(
  obj: Record<string, any> | null,
  oldUrl: string,
  newUrl: string
): Record<string, any> | null {
  if (!obj || !oldUrl || oldUrl === newUrl) return obj;
  const serialized = JSON.stringify(obj);
  const needle = JSON.stringify(oldUrl);
  if (!serialized.includes(needle)) return obj;
  return JSON.parse(serialized.split(needle).join(JSON.stringify(newUrl))) as Record<string, any>;
}
