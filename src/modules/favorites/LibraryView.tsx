import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Copy,
  Check,
  Pencil,
  Files,
  Trash2,
  Download,
  Plus,
} from 'lucide-react';
import { useStudio } from '../../contexts/StudioContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  CATEGORY_LABELS,
  formatRelativeTime,
  type StudioCategory,
  type StudioItem,
} from '../../types/studio';

interface LibraryViewProps {
  onOpenNewItem: () => void;
  onEditItem: (item: StudioItem) => void;
}

type SortKey = 'newest' | 'oldest' | 'title';
type LibraryTab = 'all' | 'favorites';

export function LibraryView({ onOpenNewItem, onEditItem }: LibraryViewProps) {
  const { items, loadingData, dataError, toggleFavorite, duplicateItem, deleteItem, pushToast } =
    useStudio();

  const [tab, setTab] = useState<LibraryTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StudioCategory>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<StudioItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const scopedItems = useMemo(() => {
    return tab === 'favorites' ? items.filter((i) => i.isFavorite) : items;
  }, [items, tab]);

  const folders = useMemo(() => {
    const unique = new Set<string>();
    scopedItems.forEach((i) => {
      if (i.folder) unique.add(i.folder);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [scopedItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedItems.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (folderFilter !== 'all' && item.folder !== folderFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'id-ID');
      const timeA = a.updatedAt?.toMillis() || a.createdAt?.toMillis() || 0;
      const timeB = b.updatedAt?.toMillis() || b.createdAt?.toMillis() || 0;
      return sortBy === 'newest' ? timeB - timeA : timeA - timeB;
    });
  }, [scopedItems, search, categoryFilter, folderFilter, sortBy]);

  const handleCopy = async (item: StudioItem) => {
    await navigator.clipboard.writeText(item.content);
    setCopiedId(item.id);
    pushToast('Konten disalin', item.title, 'info');
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExportItem = (item: StudioItem) => {
    const content = [
      `Judul: ${item.title}`,
      `Kategori: ${CATEGORY_LABELS[item.category]}`,
      `Folder: ${item.folder}`,
      `Tag: ${item.tags.join(', ') || '-'}`,
      `Modul: ${item.sourceModule}`,
      `Model: ${item.modelUsed}`,
      '',
      item.content,
      item.notes ? `\nCatatan:\n${item.notes}` : '',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'karya'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('File diekspor', `${item.title}.txt`, 'success');
  };

  const handleExportAllJson = () => {
    const exportPayload = filteredItems.map((i) => ({
      title: i.title,
      category: i.category,
      folder: i.folder,
      tags: i.tags,
      isFavorite: i.isFavorite,
      content: i.content,
      notes: i.notes,
      sourceModule: i.sourceModule,
      modelUsed: i.modelUsed,
    }));
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mrday-${tab}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Koleksi diekspor', `${filteredItems.length} item disimpan ke JSON.`, 'success');
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteItem(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const filterButtons: Array<{ id: 'all' | StudioCategory; label: string }> = [
    { id: 'all', label: 'Semua' },
    { id: 'prompt', label: 'Prompt' },
    { id: 'narration', label: 'Narasi' },
    { id: 'audio', label: 'Audio' },
    { id: 'keyword', label: 'Keyword' },
    { id: 'roast', label: 'Roasting' },
    { id: 'analysis', label: 'Analisis' },
  ];

  const favCount = items.filter((i) => i.isFavorite).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Tersimpan
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Semua riwayat dan karya favorit dalam satu tempat yang rapi.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {filteredItems.length > 0 && (
            <button
              type="button"
              onClick={handleExportAllJson}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor JSON
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewItem}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Karya
          </button>
        </div>
      </div>

      {/* Unified Tab Switch */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0E0F19] border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors tabular-nums whitespace-nowrap ${
            tab === 'all'
              ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
              : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
          }`}
        >
          Semua Riwayat ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('favorites')}
          className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors tabular-nums whitespace-nowrap ${
            tab === 'favorites'
              ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
              : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
          }`}
        >
          Favorit ({favCount})
        </button>
      </div>

      <div className="studio-surface rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#62647A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, isi konten, folder, atau tag..."
              className="w-full h-10 pl-10 pr-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Filter folder"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-xs font-medium text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
            >
              <option value="all" className="bg-[#121421]">
                Semua Folder
              </option>
              {folders.map((f) => (
                <option key={f} value={f} className="bg-[#121421]">
                  {f}
                </option>
              ))}
            </select>

            <select
              aria-label="Urutkan"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-xs font-medium text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
            >
              <option value="newest" className="bg-[#121421]">
                Terbaru
              </option>
              <option value="oldest" className="bg-[#121421]">
                Terlama
              </option>
              <option value="title" className="bg-[#121421]">
                Judul A–Z
              </option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setCategoryFilter(btn.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === btn.id
                  ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                  : 'text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              {btn.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-[#62647A] tabular-nums">
            {filteredItems.length} item
          </span>
        </div>
      </div>

      {dataError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-200">
          {dataError}
        </div>
      )}

      {loadingData ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="studio-surface rounded-2xl h-44 animate-pulse" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="studio-surface rounded-2xl py-16 px-6 text-center">
          <h3 className="font-display text-lg font-semibold text-[#F2F1FA]">
            {tab === 'favorites' ? 'Belum ada item favorit' : 'Belum ada karya tersimpan'}
          </h3>
          <p className="text-sm text-[#85869D] mt-2 max-w-md mx-auto">
            {search || categoryFilter !== 'all' || folderFilter !== 'all'
              ? 'Tidak ada hasil yang cocok dengan filter saat ini.'
              : 'Gunakan Prompt Finder, Prompt Enhancer, Narasi, atau Roasting Studio lalu simpan hasilnya.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const updatedDate = item.updatedAt?.toDate() || item.createdAt?.toDate() || null;
            return (
              <article
                key={item.id}
                className="studio-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#85869D] mb-1.5">
                        <span className="text-[#D77CFF] font-medium">
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.folder}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeTime(updatedDate)}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#F2F1FA] break-words">
                        {item.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(item)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                        item.isFavorite
                          ? 'text-[#D77CFF] hover:text-[#F2F1FA]'
                          : 'text-[#62647A] hover:text-[#F2F1FA]'
                      }`}
                      aria-label={item.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
                    >
                      <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <p className="text-sm text-[#C8C7DA] mt-3 whitespace-pre-wrap line-clamp-4 leading-relaxed">
                    {item.content}
                  </p>

                  {item.tags.length > 0 && (
                    <p className="text-xs text-[#62647A] mt-3 truncate">
                      {item.tags.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#62647A] truncate">
                    {item.sourceModule} · {item.modelUsed}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      className="p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] cursor-pointer"
                      aria-label="Salin konten"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] cursor-pointer"
                      aria-label="Edit item"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateItem(item)}
                      className="p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] cursor-pointer"
                      aria-label="Duplikat item"
                    >
                      <Files className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportItem(item)}
                      className="p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] cursor-pointer"
                      aria-label="Ekspor TXT"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      className="p-2 rounded-lg text-[#85869D] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Hapus item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus karya ini?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" akan dihapus secara permanen dari akun cloud Anda.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        destructive
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
