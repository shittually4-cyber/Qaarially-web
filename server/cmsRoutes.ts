import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  loadCmsStore,
  nowDisplayTimestamp,
  removeMediaFileFromDisk,
  replaceUrlReferences,
  resolveSafeMediaPath,
  saveCmsStore,
  writeMediaDataUrlToDisk,
} from './cmsStore.ts';

type AuthMiddleware = (req: Request, res: Response, next: NextFunction) => void;

const PAGE_ID_TO_KEY: Record<string, string> = {
  home: 'home',
  about: 'about',
  courses: 'courses',
  admission: 'admission',
  contact: 'contact',
  faq: 'faq',
  global: 'global',
  navigation: 'navigation',
};

function getAdminActor(res: Response): string {
  const session = res.locals.adminSession as { displayName?: string; email?: string } | undefined;
  return session?.displayName || session?.email || 'Administrator';
}

function buildInitialPageMeta(ts: string) {
  const base = {
    status: 'published',
    lastSavedAt: ts,
    lastPublishedAt: ts,
    hasUnpublishedChanges: false,
  };
  return {
    home: { ...base },
    about: { ...base },
    courses: { ...base },
    admission: { ...base },
    contact: { ...base },
    faq: { ...base },
    global: { ...base },
    navigation: { ...base },
  };
}

/** Public read-only endpoints for published website content and uploaded media files. */
export function createPublicCmsRouter() {
  const router = express.Router();

  // Strictly returns published content only — never drafts, revisions, or admin metadata.
  router.get('/published', (_req, res) => {
    const store = loadCmsStore();
    if (!store.seeded || !store.published) {
      res.json({ ok: true, seeded: false, published: null });
      return;
    }
    res.json({ ok: true, seeded: true, published: store.published });
  });

  // Serves uploaded media files safely with strict path confinement and safe headers.
  router.get('/media/:filename', (req, res) => {
    const safePath = resolveSafeMediaPath(req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ ok: false, error: 'Media asset not found.' });
      return;
    }

    const store = loadCmsStore();
    const asset = store.mediaLibrary.find((m) => m.filename === req.params.filename);
    const mimeType = asset?.mimeType || 'application/octet-stream';
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    // Force attachment download on SVG or PDF to prevent inline script execution in browser origin.
    if (mimeType === 'image/svg+xml' || mimeType === 'application/pdf') {
      const downloadName = (asset?.name || req.params.filename).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    }
    res.sendFile(safePath);
  });

  return router;
}

/** Administrator-only CMS management routes (drafts, preview data, publish, history, media). */
export function createAdminCmsRouter(requireAdminAuth: AuthMiddleware) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '8mb' }));

  // Load full CMS state (draft, published, pageMeta, mediaLibrary, revisions).
  router.get('/state', (_req, res) => {
    const store = loadCmsStore();
    res.json({ ok: true, ...store });
  });

  // One-time bootstrap seed from the application's baseline content (preserves real institute identity).
  router.post('/bootstrap', (req, res) => {
    const store = loadCmsStore();
    if (store.seeded && store.published && store.draft) {
      res.json({ ok: true, alreadySeeded: true, ...store });
      return;
    }
    const content = req.body?.content;
    if (!content || typeof content !== 'object') {
      res.status(400).json({ ok: false, error: 'Baseline website content object is required.' });
      return;
    }
    const ts = nowDisplayTimestamp();
    store.seeded = true;
    store.published = structuredClone(content);
    store.draft = structuredClone(content);
    store.pageMeta = buildInitialPageMeta(ts);
    store.revisions = [
      {
        id: `rev-${crypto.randomUUID()}`,
        pageId: 'home',
        pageLabel: 'Initial Website Seed',
        action: 'Published',
        summary: 'Baseline public website content seeded into server storage.',
        author: getAdminActor(res),
        timestamp: ts,
        snapshot: structuredClone(content),
        previousPublishedSnapshot: null,
      },
    ];
    saveCmsStore(store);
    res.status(201).json({ ok: true, alreadySeeded: false, ...store });
  });

  // Persist draft edits silently (never modifies published public content).
  router.put('/draft', (req, res) => {
    const store = loadCmsStore();
    const draft = req.body?.draft;
    const pageMeta = req.body?.pageMeta;
    if (!draft || typeof draft !== 'object') {
      res.status(400).json({ ok: false, error: 'Draft content object is required.' });
      return;
    }
    store.seeded = true;
    if (!store.published) store.published = structuredClone(draft);
    store.draft = structuredClone(draft);
    if (pageMeta && typeof pageMeta === 'object') {
      store.pageMeta = pageMeta;
    }
    saveCmsStore(store);
    res.json({ ok: true, savedAt: nowDisplayTimestamp() });
  });

  // Save explicit draft checkpoint and append revision entry.
  router.post('/draft/save', (req, res) => {
    const store = loadCmsStore();
    const pageId = typeof req.body?.pageId === 'string' ? req.body.pageId : 'home';
    const pageLabel = typeof req.body?.pageLabel === 'string' ? req.body.pageLabel : pageId;
    const summary =
      typeof req.body?.summary === 'string' && req.body.summary.trim()
        ? req.body.summary.trim().slice(0, 300)
        : `Saved draft edits for ${pageLabel}.`;
    const draft = req.body?.draft && typeof req.body.draft === 'object' ? req.body.draft : store.draft;
    if (!draft) {
      res.status(400).json({ ok: false, error: 'No draft content available to save.' });
      return;
    }
    const ts = nowDisplayTimestamp();
    store.draft = structuredClone(draft);
    store.pageMeta[pageId] = {
      status: 'draft',
      lastSavedAt: ts,
      lastPublishedAt: store.pageMeta[pageId]?.lastPublishedAt || 'Not published yet',
      hasUnpublishedChanges: true,
    };
    const revision = {
      id: `rev-${crypto.randomUUID()}`,
      pageId,
      pageLabel,
      action: 'Saved Draft' as const,
      summary,
      author: getAdminActor(res),
      timestamp: ts,
      snapshot: structuredClone(draft),
      previousPublishedSnapshot: store.published ? structuredClone(store.published) : null,
    };
    store.revisions.unshift(revision);
    saveCmsStore(store);
    res.json({ ok: true, pageMeta: store.pageMeta, revision });
  });

  // Publish one page/section or all pending draft changes to live public content.
  router.post('/publish', (req, res) => {
    const store = loadCmsStore();
    const pageId = typeof req.body?.pageId === 'string' ? req.body.pageId : 'all';
    const pageLabel =
      typeof req.body?.pageLabel === 'string' ? req.body.pageLabel : 'All Website Pages';
    const summary =
      typeof req.body?.summary === 'string' && req.body.summary.trim()
        ? req.body.summary.trim().slice(0, 300)
        : `Published updated ${pageLabel} live to the public website.`;
    const incomingDraft =
      req.body?.draft && typeof req.body.draft === 'object' ? req.body.draft : store.draft;
    if (!incomingDraft) {
      res.status(400).json({ ok: false, error: 'No draft content available to publish.' });
      return;
    }

    const previousPublished = store.published ? structuredClone(store.published) : null;
    store.draft = structuredClone(incomingDraft);
    store.seeded = true;
    const ts = nowDisplayTimestamp();

    if (pageId === 'all') {
      store.published = structuredClone(incomingDraft);
      for (const key of Object.keys({ ...buildInitialPageMeta(ts), ...store.pageMeta })) {
        store.pageMeta[key] = {
          status: 'published',
          lastSavedAt: ts,
          lastPublishedAt: ts,
          hasUnpublishedChanges: false,
        };
      }
    } else {
      const sectionKey = PAGE_ID_TO_KEY[pageId];
      const basePublished = store.published ? structuredClone(store.published) : structuredClone(incomingDraft);
      if (sectionKey) {
        basePublished[sectionKey] = structuredClone(incomingDraft[sectionKey]);
        if (pageId === 'contact' && store.pageMeta.global?.hasUnpublishedChanges) {
          basePublished.global = structuredClone(incomingDraft.global);
          store.pageMeta.global = {
            status: 'published',
            lastSavedAt: ts,
            lastPublishedAt: ts,
            hasUnpublishedChanges: false,
          };
        }
      } else {
        basePublished.customPages = structuredClone(incomingDraft.customPages);
      }
      store.published = basePublished;
      store.pageMeta[pageId] = {
        status: 'published',
        lastSavedAt: ts,
        lastPublishedAt: ts,
        hasUnpublishedChanges: false,
      };
    }

    const revision = {
      id: `rev-${crypto.randomUUID()}`,
      pageId: pageId === 'all' ? 'global' : pageId,
      pageLabel,
      action: 'Published' as const,
      summary,
      author: getAdminActor(res),
      timestamp: ts,
      snapshot: structuredClone(store.published!),
      previousPublishedSnapshot: previousPublished,
    };
    store.revisions.unshift(revision);
    saveCmsStore(store);
    res.json({ ok: true, published: store.published, pageMeta: store.pageMeta, revision });
  });

  // Discard unpublished draft changes for one page.
  router.post('/discard', (req, res) => {
    const store = loadCmsStore();
    const pageId = typeof req.body?.pageId === 'string' ? req.body.pageId : '';
    if (!pageId || !store.published || !store.draft) {
      res.status(400).json({ ok: false, error: 'Nothing to discard.' });
      return;
    }
    const sectionKey = PAGE_ID_TO_KEY[pageId];
    if (sectionKey) {
      store.draft[sectionKey] = structuredClone(store.published[sectionKey]);
    } else {
      store.draft.customPages = structuredClone(store.published.customPages);
    }
    const ts = nowDisplayTimestamp();
    store.pageMeta[pageId] = {
      status: 'published',
      lastSavedAt: store.pageMeta[pageId]?.lastPublishedAt || ts,
      lastPublishedAt: store.pageMeta[pageId]?.lastPublishedAt || ts,
      hasUnpublishedChanges: false,
    };
    saveCmsStore(store);
    res.json({ ok: true, draft: store.draft, pageMeta: store.pageMeta });
  });

  // Restore any earlier revision snapshot.
  router.post('/revisions/:id/restore', (req, res) => {
    const store = loadCmsStore();
    const target = store.revisions.find((r) => r.id === req.params.id);
    if (!target || !target.snapshot) {
      res.status(404).json({ ok: false, error: 'Revision snapshot not found.' });
      return;
    }
    const previousPublished = store.published ? structuredClone(store.published) : null;
    const restored = structuredClone(target.snapshot);
    const ts = nowDisplayTimestamp();
    store.draft = structuredClone(restored);
    store.published = structuredClone(restored);
    store.pageMeta = buildInitialPageMeta(ts);
    const revision = {
      id: `rev-${crypto.randomUUID()}`,
      pageId: target.pageId,
      pageLabel: target.pageLabel,
      action: 'Restored' as const,
      summary: `Restored snapshot from ${target.timestamp} (${target.pageLabel}).`,
      author: getAdminActor(res),
      timestamp: ts,
      snapshot: structuredClone(restored),
      previousPublishedSnapshot: previousPublished,
    };
    store.revisions.unshift(revision);
    saveCmsStore(store);
    res.json({ ok: true, published: store.published, draft: store.draft, pageMeta: store.pageMeta, revision });
  });

  // Reset CMS content to supplied baseline defaults.
  router.post('/reset', (req, res) => {
    const content = req.body?.content;
    if (!content || typeof content !== 'object') {
      res.status(400).json({ ok: false, error: 'Baseline website content object is required.' });
      return;
    }
    const store = loadCmsStore();
    const previousPublished = store.published ? structuredClone(store.published) : null;
    const ts = nowDisplayTimestamp();
    store.seeded = true;
    store.draft = structuredClone(content);
    store.published = structuredClone(content);
    store.pageMeta = buildInitialPageMeta(ts);
    const revision = {
      id: `rev-${crypto.randomUUID()}`,
      pageId: 'global',
      pageLabel: 'All Website Pages',
      action: 'Restored' as const,
      summary: 'Reset public website content to original baseline defaults.',
      author: getAdminActor(res),
      timestamp: ts,
      snapshot: structuredClone(content),
      previousPublishedSnapshot: previousPublished,
    };
    store.revisions.unshift(revision);
    saveCmsStore(store);
    res.json({ ok: true, published: store.published, draft: store.draft, pageMeta: store.pageMeta, revision });
  });

  // Persist admin CMS profile display metadata.
  router.put('/profile', (req, res) => {
    const store = loadCmsStore();
    store.adminProfile = {
      name: String(req.body?.name || 'Administrator').slice(0, 120),
      roleTitle: String(req.body?.roleTitle || 'Website Administrator').slice(0, 120),
      email: String(req.body?.email || '').slice(0, 180),
      lastLoginAt: nowDisplayTimestamp(),
    };
    saveCmsStore(store);
    res.json({ ok: true, adminProfile: store.adminProfile });
  });

  // Upload new asset into confined server disk storage (/data/media).
  router.post('/media', (req, res) => {
    const { name, category, mimeType, dataUrl, altText } = req.body || {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      res.status(400).json({ ok: false, error: 'Valid file data URL is required.' });
      return;
    }
    try {
      const saved = writeMediaDataUrlToDisk(dataUrl, typeof mimeType === 'string' ? mimeType : undefined);
      const validCategories = ['Image', 'Banner', 'Logo', 'Document'];
      const asset = {
        id: `med-${crypto.randomUUID()}`,
        name: String(name || saved.filename).slice(0, 180),
        category: validCategories.includes(category) ? category : 'Image',
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        filename: saved.filename,
        dataUrl: `/api/cms/media/${saved.filename}`,
        uploadedAt: nowDisplayTimestamp(),
        altText: String(altText || '').slice(0, 240),
      };
      const store = loadCmsStore();
      store.mediaLibrary.unshift(asset);
      saveCmsStore(store);
      res.status(201).json({ ok: true, asset });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to upload media file.',
      });
    }
  });

  // Replace existing media asset and update all draft/published URL references automatically.
  router.put('/media/:id', (req, res) => {
    const store = loadCmsStore();
    const asset = store.mediaLibrary.find((m) => m.id === req.params.id);
    if (!asset) {
      res.status(404).json({ ok: false, error: 'Media asset not found.' });
      return;
    }
    const { dataUrl, mimeType, name } = req.body || {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      res.status(400).json({ ok: false, error: 'Valid replacement file is required.' });
      return;
    }
    try {
      const oldFilename = asset.filename;
      const oldUrl = asset.dataUrl;
      const saved = writeMediaDataUrlToDisk(dataUrl, typeof mimeType === 'string' ? mimeType : undefined);
      const nextUrl = `/api/cms/media/${saved.filename}`;

      asset.filename = saved.filename;
      asset.dataUrl = nextUrl;
      asset.mimeType = saved.mimeType;
      asset.sizeBytes = saved.sizeBytes;
      asset.name = typeof name === 'string' && name.trim() ? name.trim().slice(0, 180) : asset.name;
      asset.uploadedAt = nowDisplayTimestamp();

      store.draft = replaceUrlReferences(store.draft, oldUrl, nextUrl);
      store.published = replaceUrlReferences(store.published, oldUrl, nextUrl);
      saveCmsStore(store);
      removeMediaFileFromDisk(oldFilename);

      res.json({
        ok: true,
        asset,
        draft: store.draft,
        published: store.published,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to replace media asset.',
      });
    }
  });

  // Delete unused media file safely.
  router.delete('/media/:id', (req, res) => {
    const store = loadCmsStore();
    const idx = store.mediaLibrary.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Media asset not found.' });
      return;
    }
    const [removed] = store.mediaLibrary.splice(idx, 1);
    saveCmsStore(store);
    removeMediaFileFromDisk(removed.filename);
    res.json({ ok: true, allowedMimeTypes: Object.keys(ALLOWED_MEDIA_MIME_TYPES) });
  });

  return router;
}
