import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { MediaAsset } from '../../types/cms';
import { ConfirmDialog, EmptyState } from '../common/UiPrimitives';

const MAX_RECOMMENDED_BYTES = 2.5 * 1024 * 1024;
const CATEGORIES: Array<'All' | MediaAsset['category']> = ['All', 'Image', 'Banner', 'Logo', 'Document'];

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isImageAsset = (asset: MediaAsset): boolean =>
  asset.mimeType.startsWith('image/') ||
  asset.dataUrl.startsWith('data:image/') ||
  /\.(png|jpe?g|webp|gif|svg)$/i.test(asset.name);

export function MediaLibraryView() {
  const {
    mediaLibrary,
    uploadMediaAssetAsync,
    replaceMediaAssetAsync,
    deleteMediaAssetAsync,
    isMediaUrlReferenced,
    storageWarning,
  } = useCms();
  const { showToast } = useInstitute();

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'All' | MediaAsset['category']>('All');
  const [uploadCategory, setUploadCategory] = useState<MediaAsset['category']>('Image');
  const [altText, setAltText] = useState('');
  const [query, setQuery] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mediaLibrary.filter((asset) => {
      if (categoryFilter !== 'All' && asset.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.altText.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q)
      );
    });
  }, [mediaLibrary, categoryFilter, query]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    if (file.size > MAX_RECOMMENDED_BYTES) {
      setUploadError(
        `This file is ${formatBytes(file.size)}. Please keep uploads under 4 MB (recommended 2.5 MB).`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setUploadError('Could not read the selected file. Please try another file.');
        return;
      }
      setBusy(true);
      const uploaded = await uploadMediaAssetAsync({
        name: file.name,
        category: uploadCategory,
        mimeType: file.type || (uploadCategory === 'Document' ? 'application/pdf' : 'image/png'),
        sizeBytes: file.size,
        dataUrl: result,
        altText: altText.trim() || file.name.replace(/\.[^.]+$/, ''),
      });
      setBusy(false);
      if (!uploaded.ok) {
        setUploadError(uploaded.error);
        return;
      }
      setAltText('');
      showToast(`Uploaded "${file.name}" to the server Media Library.`);
    };
    reader.onerror = () => {
      setUploadError('Failed to read the file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replaceTargetId) return;

    const targetId = replaceTargetId;
    setUploadError(null);
    if (file.size > MAX_RECOMMENDED_BYTES) {
      setUploadError(
        `Replacement file is ${formatBytes(file.size)}. Please keep uploads under 4 MB (recommended 2.5 MB).`
      );
      setReplaceTargetId(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setUploadError('Could not read the replacement file.');
        setReplaceTargetId(null);
        return;
      }
      setBusy(true);
      const replaced = await replaceMediaAssetAsync(
        targetId,
        result,
        file.type || 'image/png',
        file.name
      );
      setBusy(false);
      setReplaceTargetId(null);
      if (!replaced.ok) {
        setUploadError(replaced.error);
        return;
      }
      showToast('File replaced and all active website references updated automatically.');
    };
    reader.onerror = () => {
      setUploadError('Failed to read the replacement file.');
      setReplaceTargetId(null);
    };
    reader.readAsDataURL(file);
  };

  const handleCopyUrl = async (asset: MediaAsset) => {
    try {
      await navigator.clipboard.writeText(asset.dataUrl);
      setCopiedId(asset.id);
      showToast('Asset reference copied to clipboard.');
      setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 2000);
    } catch {
      showToast('Unable to copy automatically in this browser.');
    }
  };

  const deleteTargetReferenced = deleteTarget ? isMediaUrlReferenced(deleteTarget.dataUrl) : false;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-royal-800">Website Assets</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
            Media Library
          </h1>
          <p className="text-xs text-slate-600">
            Upload, preview, replace, and manage images, banners, logos, and documents used across the public website.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 shrink-0 tabular-nums">
          <span className="font-semibold text-[#0F1E36]">{mediaLibrary.length}</span>
          <span>{mediaLibrary.length === 1 ? 'stored asset' : 'stored assets'}</span>
        </div>
      </div>

      {storageWarning && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{storageWarning}</p>
        </div>
      )}

      {/* Upload Box */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#0F1E36]">Upload New Asset</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Asset Category</span>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as MediaAsset['category'])}
              className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            >
              <option value="Image">Image</option>
              <option value="Banner">Banner</option>
              <option value="Logo">Logo</option>
              <option value="Document">Document</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Description / Alt Text (optional)</span>
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="e.g. Official institute crest"
              className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </label>
          <div>
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              onChange={handleUploadFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => uploadInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {busy ? 'Uploading...' : 'Choose File to Upload'}
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Supported formats: PNG, JPEG, WebP, GIF, SVG, and PDF (up to 4 MB server limit; recommended 2.5 MB). Files are stored on the server media directory and replacing an asset automatically updates references across draft and published pages.
        </p>
        {uploadError && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 sm:border-b-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-royal-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
          />
        </div>
      </div>

      {/* Hidden replace input */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*,.pdf,.doc,.docx"
        onChange={handleReplaceFile}
        className="hidden"
      />

      {/* Asset Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title={mediaLibrary.length === 0 ? 'No uploaded assets yet' : 'No matching assets found'}
          description={
            mediaLibrary.length === 0
              ? 'Upload your official logo, banners, course images, or prospectus documents above so they can be inserted across any website page.'
              : 'Try clearing your search term or selecting a different asset category.'
          }
          actionLabel={mediaLibrary.length === 0 ? 'Upload First Asset' : undefined}
          onAction={mediaLibrary.length === 0 ? () => uploadInputRef.current?.click() : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((asset) => {
            const referenced = isMediaUrlReferenced(asset.dataUrl);
            const img = isImageAsset(asset);
            return (
              <div
                key={asset.id}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
              >
                <div className="h-40 bg-slate-50 border-b border-slate-200 flex items-center justify-center overflow-hidden relative">
                  {img ? (
                    <img
                      src={asset.dataUrl}
                      alt={asset.altText || asset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-2"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <FileText className="w-10 h-10" />
                      <span className="text-[11px] font-mono">{asset.category}</span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F1E36] truncate" title={asset.name}>
                      {asset.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span>{asset.category}</span>
                      <span className="text-slate-300">·</span>
                      <span>{formatBytes(asset.sizeBytes)}</span>
                      <span className="text-slate-300">·</span>
                      <span className={referenced ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {referenced ? 'In use' : 'Unused'}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400 font-mono">{asset.uploadedAt}</p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(asset)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-slate-200 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTargetId(asset.id);
                        replaceInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-royal-200 text-royal-800 bg-royal-50/60 rounded hover:bg-royal-50 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(asset)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-slate-200 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedId === asset.id ? (
                        <Check className="w-3 h-3 text-emerald-700" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === asset.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(asset)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer ml-auto"
                      aria-label={`Delete ${asset.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#0F1E36] truncate">{previewAsset.name}</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {previewAsset.category} · {formatBytes(previewAsset.sizeBytes)} · Uploaded {previewAsset.uploadedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 bg-slate-50 flex items-center justify-center overflow-auto min-h-[240px]">
              {isImageAsset(previewAsset) ? (
                <img
                  src={previewAsset.dataUrl}
                  alt={previewAsset.altText || previewAsset.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[60vh] max-w-full object-contain rounded border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center space-y-3">
                  <ImageIcon className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-600">
                    Document preview is not rendered inline. You can download it to inspect the file.
                  </p>
                  <a
                    href={previewAsset.dataUrl}
                    download={previewAsset.name}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900"
                  >
                    Download Document
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTargetReferenced
            ? 'Asset is currently in use on the website'
            : `Delete "${deleteTarget?.name ?? 'asset'}"?`
        }
        description={
          deleteTargetReferenced
            ? 'This file is currently referenced on one or more draft or published website pages. Deleting it from the Media Library may leave an existing reference pointing to a stored copy until you replace it on those pages. Are you sure you want to remove it from the library?'
            : 'This will permanently remove the unused asset from your Media Library.'
        }
        confirmLabel={deleteTargetReferenced ? 'Delete Anyway' : 'Delete Asset'}
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            const target = deleteTarget;
            setDeleteTarget(null);
            const res = await deleteMediaAssetAsync(target.id);
            if (!res.ok) {
              setUploadError(res.error);
              return;
            }
            showToast(`Removed "${target.name}" from Media Library.`);
          } else {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
