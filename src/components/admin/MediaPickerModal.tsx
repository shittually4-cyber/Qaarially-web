import { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { MediaAsset } from '../../types/cms';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  defaultCategory?: MediaAsset['category'];
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  defaultCategory = 'Image',
}: MediaPickerModalProps) {
  const { mediaLibrary, uploadMediaAssetAsync } = useCms();
  const [urlInput, setUrlInput] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const images = mediaLibrary.filter((m) => m.category !== 'Document');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Please keep images under 4 MB.');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setUploading(true);
      const uploaded = await uploadMediaAssetAsync({
        name: file.name,
        category: defaultCategory,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
        dataUrl,
        altText: file.name.replace(/\.[^/.]+$/, ''),
      });
      setUploading(false);
      if (!uploaded.ok) {
        setUploadError(uploaded.error);
        return;
      }
      onSelect(uploaded.asset.dataUrl);
      onClose();
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#0F1E36]">Select or Upload Media</h3>
            <p className="text-xs text-slate-500">Choose an uploaded file, upload a new image, or paste a URL.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Close media picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload from Device'}
            </button>

            <div className="flex-1 flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Or paste an image URL (https://...)"
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
              />
              <button
                type="button"
                disabled={!urlInput.trim()}
                onClick={() => {
                  onSelect(urlInput.trim());
                  setUrlInput('');
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Use URL
              </button>
            </div>
          </div>

          {uploadError && <p className="text-xs text-rose-700 font-medium">{uploadError}</p>}

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-3">
              Uploaded Library Assets ({images.length})
            </p>
            {images.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500 space-y-1">
                <ImageIcon className="w-6 h-6 mx-auto text-slate-300" />
                <p>No uploaded images yet. Upload one above or manage files in the Media Library.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-64 overflow-y-auto pr-1">
                {images.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.dataUrl);
                      onClose();
                    }}
                    className="group text-left border border-slate-200 rounded-lg overflow-hidden hover:border-royal-800 cursor-pointer bg-slate-50"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.altText || item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                    <p className="px-2 py-1.5 text-[11px] text-slate-700 truncate group-hover:text-royal-900 font-medium">
                      {item.name}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
