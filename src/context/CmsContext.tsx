import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CMS_CONTENT } from '../data/defaultCmsContent';
import {
  AdminProfileData,
  AdminSectionTab,
  CmsPageId,
  CmsSiteContent,
  ContentRevision,
  MediaAsset,
  PageMetaState,
} from '../types/cms';
import {
  AdminAuthStatus,
  AdminLoginApiResult,
  AdminSessionInfo,
  CMS_STORAGE_KEY,
  clearLegacyAdminStorage,
  fetchAdminAuthStatus,
  loginAdminRequest,
  logoutAdminRequest,
  setupFirstRunAdminRequest,
  verifyAdminSessionRequest,
} from '../utils/adminAuth';

import {
  bootstrapCmsServer,
  deleteCmsMediaOnServer,
  discardCmsDraftOnServer,
  fetchAdminCmsState,
  fetchPublishedCms,
  persistCmsDraft,
  publishCmsPageOnServer,
  replaceCmsMediaOnServer,
  resetCmsOnServer,
  restoreCmsRevisionOnServer,
  saveCmsDraftCheckpoint,
  uploadCmsMediaToServer,
} from '../utils/cmsApi';

const nowTimestamp = (): string =>
  new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const INITIAL_PAGE_META = (): Record<string, PageMetaState> => {
  const ts = nowTimestamp();
  const base: PageMetaState = {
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
};

const INITIAL_ADMIN_PROFILE: AdminProfileData = {
  name: DEFAULT_CMS_CONTENT.global.founder,
  roleTitle: 'Institute Owner & Website Administrator',
  email: DEFAULT_CMS_CONTENT.global.email,
  lastLoginAt: 'Not signed in yet',
};

const normalizeContent = (incoming: Partial<CmsSiteContent> | null | undefined): CmsSiteContent => {
  const base = clone(DEFAULT_CMS_CONTENT);
  if (!incoming) return base;
  return {
    ...base,
    ...incoming,
    global: {
      ...base.global,
      ...(incoming.global ?? {}),
      brandColors: {
        ...base.global.brandColors,
        ...(incoming.global?.brandColors ?? {}),
      },
      social: {
        ...base.global.social,
        ...(incoming.global?.social ?? {}),
      },
      phones: Array.isArray(incoming.global?.phones)
        ? incoming.global.phones
        : base.global.phones,
    },
  };
};

interface CmsContextValue {
  // Content sources
  publishedContent: CmsSiteContent;
  draftContent: CmsSiteContent;
  activeContent: CmsSiteContent; // draft during preview, published otherwise

  // Admin auth (server-verified in-memory Bearer token; never stored in localStorage/sessionStorage)
  isAdminAuthenticated: boolean;
  adminAuthToken: string | null;
  adminSession: AdminSessionInfo | null;
  adminAuthStatus: AdminAuthStatus | null;
  adminProfile: AdminProfileData;
  refreshAdminAuthStatus: () => Promise<AdminAuthStatus | null>;
  setupFirstRunAdmin: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<AdminLoginApiResult>;
  loginAdmin: (identifier: string, password: string) => Promise<AdminLoginApiResult>;
  logoutAdmin: () => Promise<void>;
  verifyAdminSession: () => Promise<boolean>;
  updateAdminProfile: (next: Partial<AdminProfileData>) => void;

  // Draft Preview
  previewDraftMode: boolean;
  previewReturnTab: AdminSectionTab;
  activeCustomSlug: string | null;
  setActiveCustomSlug: (slug: string | null) => void;
  enterDraftPreview: (returnTab: AdminSectionTab, customSlug?: string | null) => void;
  exitDraftPreview: () => AdminSectionTab;

  // Editing, Saving, Publishing & History
  pageMeta: Record<string, PageMetaState>;
  revisions: ContentRevision[];
  lastWebsiteUpdate: string;
  cmsLoading: boolean;
  cmsSaving: boolean;
  updateDraftSection: <K extends keyof CmsSiteContent>(
    section: K,
    value: CmsSiteContent[K],
    pageId?: CmsPageId
  ) => void;
  saveDraft: (pageId: CmsPageId, pageLabel: string, summary: string) => void;
  publishPage: (pageId: CmsPageId, pageLabel: string, summary?: string) => void;
  publishAllChanges: () => void;
  discardDraftChanges: (pageId: CmsPageId) => void;
  restoreRevision: (revisionId: string) => void;
  resetCmsToDefaults: () => void;
  refreshCmsState: () => Promise<void>;

  // Media Library
  mediaLibrary: MediaAsset[];
  addMediaAsset: (asset: Omit<MediaAsset, 'id' | 'uploadedAt'>) => MediaAsset;
  uploadMediaAssetAsync: (
    asset: Omit<MediaAsset, 'id' | 'uploadedAt'>
  ) => Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }>;
  replaceMediaAsset: (
    id: string,
    nextDataUrl: string,
    mimeType: string,
    sizeBytes: number,
    name?: string
  ) => void;
  replaceMediaAssetAsync: (
    id: string,
    nextDataUrl: string,
    mimeType: string,
    name?: string
  ) => Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }>;
  deleteMediaAsset: (id: string) => void;
  deleteMediaAssetAsync: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  isMediaUrlReferenced: (url: string) => boolean;

  // Persistence status notice
  storageWarning: string | null;
}

const CmsContext = createContext<CmsContextValue | undefined>(undefined);

const PAGE_ID_TO_KEY: Partial<Record<string, keyof CmsSiteContent>> = {
  home: 'home',
  about: 'about',
  courses: 'courses',
  admission: 'admission',
  contact: 'contact',
  faq: 'faq',
  global: 'global',
  navigation: 'navigation',
};

export function CmsProvider({ children }: { children: React.ReactNode }) {
  const [publishedContent, setPublishedContent] = useState<CmsSiteContent>(() =>
    clone(DEFAULT_CMS_CONTENT)
  );
  const [draftContent, setDraftContent] = useState<CmsSiteContent>(() =>
    clone(DEFAULT_CMS_CONTENT)
  );
  const [pageMeta, setPageMeta] = useState<Record<string, PageMetaState>>(() =>
    INITIAL_PAGE_META()
  );
  const [mediaLibrary, setMediaLibrary] = useState<MediaAsset[]>([]);
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [adminProfile, setAdminProfile] = useState<AdminProfileData>(INITIAL_ADMIN_PROFILE);

  const [adminAuthToken, setAdminAuthToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [previewDraftMode, setPreviewDraftMode] = useState(false);
  const [previewReturnTab, setPreviewReturnTab] = useState<AdminSectionTab>('overview');
  const [activeCustomSlug, setActiveCustomSlug] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [cmsLoading, setCmsLoading] = useState(false);
  const [cmsSaving, setCmsSaving] = useState(false);

  const draftSaveTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef<CmsSiteContent>(draftContent);
  const latestMetaRef = useRef<Record<string, PageMetaState>>(pageMeta);
  const isHydratedAdminRef = useRef(false);

  latestDraftRef.current = draftContent;
  latestMetaRef.current = pageMeta;

  const isAdminAuthenticated = Boolean(adminAuthToken && adminSession);

  // Remove any legacy browser-storage session flag or prototype CMS draft cache.
  useEffect(() => {
    clearLegacyAdminStorage();
    try {
      localStorage.removeItem(CMS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted frames.
    }
  }, []);

  // Load strictly published content for public website visitors.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetchPublishedCms();
      if (cancelled) return;
      if (res.ok && res.data.seeded && res.data.published) {
        const normalized = normalizeContent(res.data.published);
        setPublishedContent(normalized);
        if (!isHydratedAdminRef.current) {
          setDraftContent(clone(normalized));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const hydrateAdminCms = useCallback(async (token: string) => {
    setCmsLoading(true);
    setStorageWarning(null);
    try {
      const res = await fetchAdminCmsState(token);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }

      if (!res.data.seeded || !res.data.published || !res.data.draft) {
        const boot = await bootstrapCmsServer(token, DEFAULT_CMS_CONTENT);
        if (!boot.ok) {
          setStorageWarning(boot.error);
          return;
        }
        const pub = normalizeContent(boot.data.published);
        const dr = normalizeContent(boot.data.draft);
        setPublishedContent(pub);
        setDraftContent(dr);
        setPageMeta({ ...INITIAL_PAGE_META(), ...(boot.data.pageMeta ?? {}) });
        setMediaLibrary(Array.isArray(boot.data.mediaLibrary) ? boot.data.mediaLibrary : []);
        setRevisions(Array.isArray(boot.data.revisions) ? boot.data.revisions : []);
        if (boot.data.adminProfile) {
          setAdminProfile((prev) => ({ ...prev, ...boot.data.adminProfile }));
        }
        isHydratedAdminRef.current = true;
        return;
      }

      setPublishedContent(normalizeContent(res.data.published));
      setDraftContent(normalizeContent(res.data.draft));
      setPageMeta({ ...INITIAL_PAGE_META(), ...(res.data.pageMeta ?? {}) });
      setMediaLibrary(Array.isArray(res.data.mediaLibrary) ? res.data.mediaLibrary : []);
      setRevisions(Array.isArray(res.data.revisions) ? res.data.revisions : []);
      if (res.data.adminProfile) {
        setAdminProfile((prev) => ({ ...prev, ...res.data.adminProfile }));
      }
      isHydratedAdminRef.current = true;
    } finally {
      setCmsLoading(false);
    }
  }, []);

  const refreshCmsState = useCallback(async () => {
    if (adminAuthToken) {
      await hydrateAdminCms(adminAuthToken);
      return;
    }
    const res = await fetchPublishedCms();
    if (res.ok && res.data.seeded && res.data.published) {
      const normalized = normalizeContent(res.data.published);
      setPublishedContent(normalized);
      setDraftContent(clone(normalized));
    }
  }, [adminAuthToken, hydrateAdminCms]);

  // Hydrate server-side CMS state once admin signs in.
  useEffect(() => {
    if (!adminAuthToken) {
      isHydratedAdminRef.current = false;
      return;
    }
    void hydrateAdminCms(adminAuthToken);
  }, [adminAuthToken, hydrateAdminCms]);

  // Clean up pending debounced draft timer on unmount.
  useEffect(() => {
    return () => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
      }
    };
  }, []);

  const activeContent = previewDraftMode ? draftContent : publishedContent;

  // Synchronize live brand colors & favicon with active website content.
  useEffect(() => {
    const colors = activeContent.global.brandColors;
    const root = document.documentElement;
    if (colors?.royalDark) {
      root.style.setProperty('--color-royal-900', colors.royalDark);
    }
    if (colors?.royalPrimary) {
      root.style.setProperty('--color-royal-800', colors.royalPrimary);
    }
    if (colors?.goldAccent) {
      root.style.setProperty('--color-gold-500', colors.goldAccent);
    }
    if (activeContent.global.faviconUrl) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = activeContent.global.faviconUrl;
    }
  }, [activeContent.global.brandColors, activeContent.global.faviconUrl]);

  const scheduleDraftPersist = useCallback(() => {
    if (!adminAuthToken) return;
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
    }
    draftSaveTimerRef.current = window.setTimeout(async () => {
      draftSaveTimerRef.current = null;
      setCmsSaving(true);
      const res = await persistCmsDraft(
        adminAuthToken,
        latestDraftRef.current,
        latestMetaRef.current
      );
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
      } else {
        setStorageWarning(null);
      }
    }, 350);
  }, [adminAuthToken]);

  const flushDraftPersist = useCallback(() => {
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }
  }, []);

  const refreshAdminAuthStatus = async (): Promise<AdminAuthStatus | null> => {
    const status = await fetchAdminAuthStatus();
    setAdminAuthStatus(status);
    return status;
  };

  const applyAuthenticatedSession = (token: string, admin: AdminSessionInfo) => {
    setAdminAuthToken(token);
    setAdminSession(admin);
    setAdminProfile((prev) => ({
      ...prev,
      name: admin.displayName || prev.name,
      email: admin.email || prev.email,
      lastLoginAt: nowTimestamp(),
    }));
  };

  const setupFirstRunAdmin = async (
    displayName: string,
    email: string,
    password: string
  ): Promise<AdminLoginApiResult> => {
    const res = await setupFirstRunAdminRequest(displayName, email, password);
    if (res.ok && res.token && res.admin) {
      applyAuthenticatedSession(res.token, res.admin);
      setAdminAuthStatus((prev) => ({
        configured: true,
        source: 'claimed',
        emailDeliveryConfigured: prev?.emailDeliveryConfigured ?? false,
      }));
    }
    return res;
  };

  const loginAdmin = async (
    identifier: string,
    password: string
  ): Promise<AdminLoginApiResult> => {
    const res = await loginAdminRequest(identifier, password);
    if (res.ok && res.token && res.admin) {
      applyAuthenticatedSession(res.token, res.admin);
    } else if (res.code === 'AUTH_NOT_CONFIGURED') {
      await refreshAdminAuthStatus();
    }
    return res;
  };

  const verifyAdminSession = async (): Promise<boolean> => {
    if (!adminAuthToken) {
      setAdminSession(null);
      return false;
    }
    const res = await verifyAdminSessionRequest(adminAuthToken);
    if (!res.authenticated || !res.admin) {
      setAdminAuthToken(null);
      setAdminSession(null);
      return false;
    }
    setAdminSession(res.admin);
    return true;
  };

  const logoutAdmin = async (): Promise<void> => {
    flushDraftPersist();
    const tokenToRevoke = adminAuthToken;
    setAdminAuthToken(null);
    setAdminSession(null);
    setPreviewDraftMode(false);
    isHydratedAdminRef.current = false;
    // Clear private draft/revision/media state from client memory on logout.
    setDraftContent(clone(publishedContent));
    setRevisions([]);
    setMediaLibrary([]);
    setStorageWarning(null);
    clearLegacyAdminStorage();
    await logoutAdminRequest(tokenToRevoke);
  };

  const updateAdminProfile = (next: Partial<AdminProfileData>) => {
    setAdminProfile((prev) => ({ ...prev, ...next }));
  };

  const enterDraftPreview = (returnTab: AdminSectionTab, customSlug: string | null = null) => {
    setPreviewReturnTab(returnTab);
    setActiveCustomSlug(customSlug);
    setPreviewDraftMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitDraftPreview = (): AdminSectionTab => {
    setPreviewDraftMode(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return previewReturnTab;
  };

  const markDirty = (pageId: CmsPageId) => {
    const ts = nowTimestamp();
    setPageMeta((prev) => {
      const next = {
        ...prev,
        [pageId]: {
          status: prev[pageId]?.status ?? 'published',
          lastSavedAt: ts,
          lastPublishedAt: prev[pageId]?.lastPublishedAt ?? 'Not published yet',
          hasUnpublishedChanges: true,
        },
      };
      latestMetaRef.current = next;
      return next;
    });
  };

  const updateDraftSection = <K extends keyof CmsSiteContent>(
    section: K,
    value: CmsSiteContent[K],
    pageId?: CmsPageId
  ) => {
    setDraftContent((prev) => {
      const next = {
        ...prev,
        [section]: value,
      };
      latestDraftRef.current = next;
      return next;
    });
    const targetId: CmsPageId =
      pageId ?? (section === 'customPages' ? 'custom:all' : (section as CmsPageId));
    markDirty(targetId);
    scheduleDraftPersist();
  };

  const saveDraft = (pageId: CmsPageId, pageLabel: string, summary: string) => {
    flushDraftPersist();
    const ts = nowTimestamp();
    setPageMeta((prev) => ({
      ...prev,
      [pageId]: {
        status: 'draft',
        lastSavedAt: ts,
        lastPublishedAt: prev[pageId]?.lastPublishedAt ?? 'Not published yet',
        hasUnpublishedChanges: true,
      },
    }));

    if (!adminAuthToken) return;
    setCmsSaving(true);
    void saveCmsDraftCheckpoint(adminAuthToken, {
      pageId,
      pageLabel,
      summary,
      draft: latestDraftRef.current,
    }).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setPageMeta((prev) => ({ ...prev, ...res.data.pageMeta }));
      setRevisions((prev) => [res.data.revision, ...prev].slice(0, 40));
    });
  };

  const publishPage = (pageId: CmsPageId, pageLabel: string, summary?: string) => {
    flushDraftPersist();
    const ts = nowTimestamp();
    const sectionKey = PAGE_ID_TO_KEY[pageId];
    const shouldSyncGlobalWithContact =
      pageId === 'contact' && pageMeta['global']?.hasUnpublishedChanges;
    const optimisticPublished: CmsSiteContent = sectionKey
      ? {
          ...publishedContent,
          [sectionKey]: clone(draftContent[sectionKey]),
          ...(shouldSyncGlobalWithContact ? { global: clone(draftContent.global) } : {}),
        }
      : {
          ...publishedContent,
          customPages: clone(draftContent.customPages),
        };

    setPublishedContent(optimisticPublished);
    setPageMeta((prev) => ({
      ...prev,
      [pageId]: {
        status: 'published',
        lastSavedAt: ts,
        lastPublishedAt: ts,
        hasUnpublishedChanges: false,
      },
      ...(shouldSyncGlobalWithContact
        ? {
            global: {
              status: 'published',
              lastSavedAt: ts,
              lastPublishedAt: ts,
              hasUnpublishedChanges: false,
            },
          }
        : {}),
    }));

    if (!adminAuthToken) return;
    setCmsSaving(true);
    void publishCmsPageOnServer(adminAuthToken, {
      pageId,
      pageLabel,
      summary,
      draft: latestDraftRef.current,
    }).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setPublishedContent(normalizeContent(res.data.published));
      setPageMeta((prev) => ({ ...prev, ...res.data.pageMeta }));
      setRevisions((prev) => [res.data.revision, ...prev].slice(0, 40));
    });
  };

  const publishAllChanges = () => {
    flushDraftPersist();
    const ts = nowTimestamp();
    const optimisticPublished = clone(latestDraftRef.current);
    setPublishedContent(optimisticPublished);
    setPageMeta((prev) => {
      const next: Record<string, PageMetaState> = {};
      Object.keys(prev).forEach((k) => {
        next[k] = {
          status: 'published',
          lastSavedAt: ts,
          lastPublishedAt: ts,
          hasUnpublishedChanges: false,
        };
      });
      return next;
    });

    if (!adminAuthToken) return;
    setCmsSaving(true);
    void publishCmsPageOnServer(adminAuthToken, {
      pageId: 'all',
      pageLabel: 'All Website Pages',
      summary: 'Published all pending draft changes live.',
      draft: latestDraftRef.current,
    }).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setPublishedContent(normalizeContent(res.data.published));
      setPageMeta((prev) => ({ ...prev, ...res.data.pageMeta }));
      setRevisions((prev) => [res.data.revision, ...prev].slice(0, 40));
    });
  };

  const discardDraftChanges = (pageId: CmsPageId) => {
    flushDraftPersist();
    const sectionKey = PAGE_ID_TO_KEY[pageId];
    if (sectionKey) {
      setDraftContent((prev) => ({
        ...prev,
        [sectionKey]: clone(publishedContent[sectionKey]),
      }));
    } else {
      setDraftContent((prev) => ({
        ...prev,
        customPages: clone(publishedContent.customPages),
      }));
    }
    setPageMeta((prev) => ({
      ...prev,
      [pageId]: {
        status: 'published',
        lastSavedAt: prev[pageId]?.lastPublishedAt ?? nowTimestamp(),
        lastPublishedAt: prev[pageId]?.lastPublishedAt ?? nowTimestamp(),
        hasUnpublishedChanges: false,
      },
    }));

    if (!adminAuthToken) return;
    setCmsSaving(true);
    void discardCmsDraftOnServer(adminAuthToken, pageId).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setDraftContent(normalizeContent(res.data.draft));
      setPageMeta((prev) => ({ ...prev, ...res.data.pageMeta }));
    });
  };

  const restoreRevision = (revisionId: string) => {
    flushDraftPersist();
    if (!adminAuthToken) return;
    setCmsSaving(true);
    void restoreCmsRevisionOnServer(adminAuthToken, revisionId).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setPublishedContent(normalizeContent(res.data.published));
      setDraftContent(normalizeContent(res.data.draft));
      setPageMeta({ ...INITIAL_PAGE_META(), ...res.data.pageMeta });
      setRevisions((prev) => [res.data.revision, ...prev].slice(0, 40));
    });
  };

  const resetCmsToDefaults = () => {
    flushDraftPersist();
    const fresh = clone(DEFAULT_CMS_CONTENT);
    setDraftContent(fresh);
    setPublishedContent(fresh);
    setPageMeta(INITIAL_PAGE_META());

    if (!adminAuthToken) return;
    setCmsSaving(true);
    void resetCmsOnServer(adminAuthToken, fresh).then((res) => {
      setCmsSaving(false);
      if (!res.ok) {
        setStorageWarning(res.error);
        return;
      }
      setStorageWarning(null);
      setPublishedContent(normalizeContent(res.data.published));
      setDraftContent(normalizeContent(res.data.draft));
      setPageMeta({ ...INITIAL_PAGE_META(), ...res.data.pageMeta });
      setRevisions((prev) => [res.data.revision, ...prev].slice(0, 40));
    });
  };

  const uploadMediaAssetAsync = async (
    asset: Omit<MediaAsset, 'id' | 'uploadedAt'>
  ): Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }> => {
    if (!adminAuthToken) {
      return { ok: false, error: 'Administrator sign-in is required to upload media files.' };
    }
    const res = await uploadCmsMediaToServer(adminAuthToken, {
      name: asset.name,
      category: asset.category,
      mimeType: asset.mimeType,
      dataUrl: asset.dataUrl,
      altText: asset.altText,
    });
    if (!res.ok) {
      setStorageWarning(res.error);
      return { ok: false, error: res.error };
    }
    setStorageWarning(null);
    setMediaLibrary((prev) => [res.data.asset, ...prev]);
    return { ok: true, asset: res.data.asset };
  };

  const addMediaAsset = (asset: Omit<MediaAsset, 'id' | 'uploadedAt'>): MediaAsset => {
    const tempId = `med-pending-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const created: MediaAsset = {
      ...asset,
      id: tempId,
      uploadedAt: nowTimestamp(),
    };
    setMediaLibrary((prev) => [created, ...prev]);

    if (adminAuthToken) {
      void uploadCmsMediaToServer(adminAuthToken, {
        name: asset.name,
        category: asset.category,
        mimeType: asset.mimeType,
        dataUrl: asset.dataUrl,
        altText: asset.altText,
      }).then((res) => {
        if (!res.ok) {
          setStorageWarning(res.error);
          setMediaLibrary((prev) => prev.filter((m) => m.id !== tempId));
          return;
        }
        setStorageWarning(null);
        setMediaLibrary((prev) => prev.map((m) => (m.id === tempId ? res.data.asset : m)));
      });
    }
    return created;
  };

  const replaceMediaAssetAsync = async (
    id: string,
    nextDataUrl: string,
    mimeType: string,
    name?: string
  ): Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }> => {
    if (!adminAuthToken) {
      return { ok: false, error: 'Administrator sign-in is required to replace media files.' };
    }
    const res = await replaceCmsMediaOnServer(adminAuthToken, id, {
      dataUrl: nextDataUrl,
      mimeType,
      name,
    });
    if (!res.ok) {
      setStorageWarning(res.error);
      return { ok: false, error: res.error };
    }
    setStorageWarning(null);
    setMediaLibrary((prev) => prev.map((m) => (m.id === id ? res.data.asset : m)));
    setDraftContent(normalizeContent(res.data.draft));
    setPublishedContent(normalizeContent(res.data.published));
    return { ok: true, asset: res.data.asset };
  };

  const replaceMediaAsset = (
    id: string,
    nextDataUrl: string,
    mimeType: string,
    _sizeBytes: number,
    name?: string
  ) => {
    void replaceMediaAssetAsync(id, nextDataUrl, mimeType, name);
  };

  const deleteMediaAssetAsync = async (
    id: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!adminAuthToken) {
      return { ok: false, error: 'Administrator sign-in is required to delete media files.' };
    }
    const res = await deleteCmsMediaOnServer(adminAuthToken, id);
    if (!res.ok) {
      setStorageWarning(res.error);
      return { ok: false, error: res.error };
    }
    setStorageWarning(null);
    setMediaLibrary((prev) => prev.filter((m) => m.id !== id));
    return { ok: true };
  };

  const deleteMediaAsset = (id: string) => {
    void deleteMediaAssetAsync(id);
  };

  const isMediaUrlReferenced = (url: string): boolean => {
    if (!url) return false;
    const needle = JSON.stringify(url);
    return (
      JSON.stringify(draftContent).includes(needle) ||
      JSON.stringify(publishedContent).includes(needle)
    );
  };

  const lastWebsiteUpdate = useMemo(() => {
    if (revisions.length > 0) return revisions[0].timestamp;
    return 'Baseline seed';
  }, [revisions]);

  const value = useMemo<CmsContextValue>(
    () => ({
      publishedContent,
      draftContent,
      activeContent,
      isAdminAuthenticated,
      adminAuthToken,
      adminSession,
      adminAuthStatus,
      adminProfile,
      refreshAdminAuthStatus,
      setupFirstRunAdmin,
      loginAdmin,
      logoutAdmin,
      verifyAdminSession,
      updateAdminProfile,
      previewDraftMode,
      previewReturnTab,
      activeCustomSlug,
      setActiveCustomSlug,
      enterDraftPreview,
      exitDraftPreview,
      pageMeta,
      revisions,
      lastWebsiteUpdate,
      cmsLoading,
      cmsSaving,
      updateDraftSection,
      saveDraft,
      publishPage,
      publishAllChanges,
      discardDraftChanges,
      restoreRevision,
      resetCmsToDefaults,
      refreshCmsState,
      mediaLibrary,
      addMediaAsset,
      uploadMediaAssetAsync,
      replaceMediaAsset,
      replaceMediaAssetAsync,
      deleteMediaAsset,
      deleteMediaAssetAsync,
      isMediaUrlReferenced,
      storageWarning,
    }),
    [
      publishedContent,
      draftContent,
      activeContent,
      isAdminAuthenticated,
      adminAuthToken,
      adminSession,
      adminAuthStatus,
      adminProfile,
      previewDraftMode,
      previewReturnTab,
      activeCustomSlug,
      pageMeta,
      revisions,
      lastWebsiteUpdate,
      cmsLoading,
      cmsSaving,
      mediaLibrary,
      storageWarning,
      refreshCmsState,
    ]
  );

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export const useCms = () => {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error('useCms must be used within CmsProvider');
  return ctx;
};
