import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  STUDIO_LIMITS,
  type StudioCategory,
  type StudioItem,
} from '../../types/studio';
import type { CreateStudioItemInput, UpdateStudioItemInput } from '../../contexts/StudioContext';

interface StudioItemModalProps {
  open: boolean;
  editingItem?: StudioItem | null;
  defaultFavorite?: boolean;
  onClose: () => void;
  onCreate: (input: CreateStudioItemInput) => Promise<void>;
  onUpdate: (id: string, input: UpdateStudioItemInput) => Promise<void>;
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as StudioCategory[];

export function StudioItemModal({
  open,
  editingItem,
  defaultFavorite = false,
  onClose,
  onCreate,
  onUpdate,
}: StudioItemModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StudioCategory>('prompt');
  const [folder, setFolder] = useState('Umum');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(defaultFavorite);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingItem) {
      setTitle(editingItem.title);
      setCategory(editingItem.category);
      setFolder(editingItem.folder);
      setTags(editingItem.tags.join(', '));
      setContent(editingItem.content);
      setNotes(editingItem.notes);
      setIsFavorite(editingItem.isFavorite);
    } else {
      setTitle('');
      setCategory('prompt');
      setFolder('Umum');
      setTags('');
      setContent('');
      setNotes('');
      setIsFavorite(defaultFavorite);
    }
  }, [open, editingItem, defaultFavorite]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Judul dan isi konten wajib diisi.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      if (editingItem) {
        await onUpdate(editingItem.id, {
          title,
          folder,
          tags,
          content,
          notes,
          isFavorite,
        });
      } else {
        await onCreate({
          title,
          content,
          category,
          folder,
          tags,
          notes,
          isFavorite,
          sourceModule: 'Studio Workspace',
          modelUsed: 'Manual',
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-modal-title"
    >
      <div className="studio-surface rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between gap-4">
          <h2 id="item-modal-title" className="font-display text-lg font-semibold text-[#F2F1FA]">
            {editingItem ? 'Edit Karya Tersimpan' : 'Simpan Karya Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#85869D] hover:text-[#F2F1FA] cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label htmlFor="item-title" className="block text-xs text-[#85869D] mb-1.5">
              Judul Karya
            </label>
            <input
              id="item-title"
              type="text"
              required
              maxLength={STUDIO_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Prompt Opening Horor Hutan Kabut"
              className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="item-category" className="block text-xs text-[#85869D] mb-1.5">
                Kategori
              </label>
              <select
                id="item-category"
                value={category}
                disabled={Boolean(editingItem)}
                onChange={(e) => setCategory(e.target.value as StudioCategory)}
                className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none disabled:opacity-60"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#121421]">
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="item-folder" className="block text-xs text-[#85869D] mb-1.5">
                Folder
              </label>
              <input
                id="item-folder"
                type="text"
                maxLength={STUDIO_LIMITS.FOLDER_MAX}
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="Misalnya: YouTube Shorts"
                className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="item-tags" className="block text-xs text-[#85869D] mb-1.5">
              Tag (pisahkan dengan koma, maksimal 10)
            </label>
            <input
              id="item-tags"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="cinematic, horor, shorts"
              className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="item-content" className="block text-xs text-[#85869D] mb-1.5">
              Isi Konten (Prompt / Narasi / Script)
            </label>
            <textarea
              id="item-content"
              required
              rows={6}
              maxLength={STUDIO_LIMITS.CONTENT_MAX}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tempelkan atau tulis detail prompt, narasi, atau catatan produksi Anda di sini..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
            />
          </div>

          <div>
            <label htmlFor="item-notes" className="block text-xs text-[#85869D] mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="item-notes"
              type="text"
              maxLength={STUDIO_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kamera, suara karakter, atau target durasi..."
              className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#F2F1FA] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={isFavorite}
              onChange={(e) => setIsFavorite(e.target.checked)}
              className="w-4 h-4 rounded accent-[#9370FF]"
            />
            Tandai sebagai Favorit
          </label>

          {error && (
            <p className="text-xs text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-sm font-medium text-[#F2F1FA] cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Karya'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
