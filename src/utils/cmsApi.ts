import {
  AdminProfileData,
  CmsSiteContent,
  ContentRevision,
  MediaAsset,
  PageMetaState,
} from '../types/cms';

async function cmsFetch<T>(url: string, options: RequestInit = {}, token?: string | null) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      return {
        ok: false as const,
        error: typeof data.error === 'string' ? data.error : `CMS request failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: data as unknown as T };
  } catch {
    return { ok: false as const, error: 'Unable to reach CMS server.' };
  }
}

export interface ServerCmsState {
  seeded: boolean;
  published: CmsSiteContent | null;
  draft: CmsSiteContent | null;
  pageMeta: Record<string, PageMetaState>;
  mediaLibrary: MediaAsset[];
  revisions: ContentRevision[];
  adminProfile: AdminProfileData | null;
}

export function fetchPublishedCms() {
  return cmsFetch<{ seeded: boolean; published: CmsSiteContent | null }>('/api/cms/published');
}

export function fetchAdminCmsState(token: string | null) {
  return cmsFetch<ServerCmsState>('/api/admin/cms/state', {}, token);
}

export function bootstrapCmsServer(token: string | null, content: CmsSiteContent) {
  return cmsFetch<ServerCmsState>(
    '/api/admin/cms/bootstrap',
    { method: 'POST', body: JSON.stringify({ content }) },
    token
  );
}

export function persistCmsDraft(
  token: string | null,
  draft: CmsSiteContent,
  pageMeta: Record<string, PageMetaState>
) {
  return cmsFetch<{ savedAt: string }>(
    '/api/admin/cms/draft',
    { method: 'PUT', body: JSON.stringify({ draft, pageMeta }) },
    token
  );
}

export function saveCmsDraftCheckpoint(
  token: string | null,
  payload: { pageId: string; pageLabel: string; summary: string; draft: CmsSiteContent }
) {
  return cmsFetch<{ pageMeta: Record<string, PageMetaState>; revision: ContentRevision }>(
    '/api/admin/cms/draft/save',
    { method: 'POST', body: JSON.stringify(payload) },
    token
  );
}

export function publishCmsPageOnServer(
  token: string | null,
  payload: { pageId: string; pageLabel: string; summary?: string; draft: CmsSiteContent }
) {
  return cmsFetch<{
    published: CmsSiteContent;
    pageMeta: Record<string, PageMetaState>;
    revision: ContentRevision;
  }>('/api/admin/cms/publish', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function discardCmsDraftOnServer(token: string | null, pageId: string) {
  return cmsFetch<{ draft: CmsSiteContent; pageMeta: Record<string, PageMetaState> }>(
    '/api/admin/cms/discard',
    { method: 'POST', body: JSON.stringify({ pageId }) },
    token
  );
}

export function restoreCmsRevisionOnServer(token: string | null, revisionId: string) {
  return cmsFetch<{
    published: CmsSiteContent;
    draft: CmsSiteContent;
    pageMeta: Record<string, PageMetaState>;
    revision: ContentRevision;
  }>(`/api/admin/cms/revisions/${encodeURIComponent(revisionId)}/restore`, { method: 'POST' }, token);
}

export function resetCmsOnServer(token: string | null, content: CmsSiteContent) {
  return cmsFetch<{
    published: CmsSiteContent;
    draft: CmsSiteContent;
    pageMeta: Record<string, PageMetaState>;
    revision: ContentRevision;
  }>('/api/admin/cms/reset', { method: 'POST', body: JSON.stringify({ content }) }, token);
}

export function uploadCmsMediaToServer(
  token: string | null,
  payload: { name: string; category: MediaAsset['category']; mimeType: string; dataUrl: string; altText: string }
) {
  return cmsFetch<{ asset: MediaAsset }>(
    '/api/admin/cms/media',
    { method: 'POST', body: JSON.stringify(payload) },
    token
  );
}

export function replaceCmsMediaOnServer(
  token: string | null,
  id: string,
  payload: { dataUrl: string; mimeType: string; name?: string }
) {
  return cmsFetch<{ asset: MediaAsset; draft: CmsSiteContent; published: CmsSiteContent }>(
    `/api/admin/cms/media/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token
  );
}

export function deleteCmsMediaOnServer(token: string | null, id: string) {
  return cmsFetch(`/api/admin/cms/media/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}
