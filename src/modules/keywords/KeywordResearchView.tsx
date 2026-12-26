import { useRef, useState } from 'react';
import {
  Search,
  UploadCloud,
  X,
  Copy,
  Check,
  BookmarkPlus,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { requestKeywordResearch, type KeywordResearchResponse } from '../../lib/api';
import { processMediaFiles, type EncodedFrame } from '../../lib/media';
import { ModelSelector } from '../../components/ModelSelector';
import type { FreeModelId } from '../../types/studio';

const PLATFORMS = ['YouTube Shorts', 'YouTube', 'TikTok', 'Instagram Reels'] as const;

export function KeywordResearchView() {
  const { syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [platform, setPlatform] = useState<string>(PLATFORMS[0]);
  const [topic, setTopic] = useState('');
  const [sourceType, setSourceType] = useState<'text' | 'image' | 'video'>('text');
  const [frames, setFrames] = useState<EncodedFrame[]>([]);
  const [processingFile, setProcessingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<KeywordResearchResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleFileChange = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setProcessingFile(true);
    try {
      const processed = await processMediaFiles(fileList, { maxImages: 3, frameCount: 3 });
      setSourceType(processed.sourceType);
      setFrames(processed.frames);
      pushToast(
        processed.sourceType === 'video' ? 'Frame video diekstrak' : 'Gambar siap dianalisis',
        `${processed.frames.length} referensi visual dilampirkan.`,
        'success',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file.');
    } finally {
      setProcessingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (topic.trim().length < 2 && frames.length === 0) {
      setError('Masukkan topik konten atau unggah video/gambar terlebih dahulu.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await requestKeywordResearch({
        topic: topic.trim(),
        platform,
        aiModel,
        sourceType: frames.length > 0 ? sourceType : 'text',
        images:
          frames.length > 0
            ? frames.map((f) => ({ mimeType: f.mimeType, data: f.data }))
            : undefined,
      });

      setResult(res);
      await logActivity({
        action: 'Riset Keyword Konten',
        module: 'Riset Keyword',
        summary: `${platform}: "${(topic || res.topicSummary).slice(0, 60)}"`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Riset keyword selesai', `${res.primaryKeywords.length} keyword utama ditemukan.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melakukan riset keyword.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    pushToast('Disalin ke clipboard', undefined, 'info');
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSave = async () => {
    if (!result) return;
    const content = [
      `TOPIK: ${result.topicSummary}`,
      `SEARCH INTENT: ${result.searchIntent}`,
      `KEYWORD UTAMA:\n${result.primaryKeywords.join(', ')}`,
      `\nLONG-TAIL:\n${result.longTailKeywords.join('\n')}`,
      `\nIDE JUDUL:\n${result.titleSuggestions.map((t) => `- ${t}`).join('\n')}`,
      `\nHASHTAG:\n${result.hashtagSuggestions.join(' ')}`,
      `\nTAG:\n${result.tags.join(', ')}`,
      `\nDESKRIPSI:\n${result.descriptionDraft}`,
      `\nSUMBER: ${result.dataSourceLabel}`,
    ].join('\n');

    await createItem({
      title: `Keyword · ${(topic || result.topicSummary).slice(0, 80)}`,
      content,
      category: 'keyword',
      folder: platform,
      tags: [platform, ...result.primaryKeywords.slice(0, 5)],
      isFavorite: false,
      sourceModule: 'Riset Keyword',
      modelUsed: result.model,
      notes: result.competitionNote,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Riset Keyword
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Cari keyword, judul, hashtag, dan celah konten dari ide teks atau langsung upload video Anda.
          </p>
        </div>
        <ModelSelector value={aiModel} onChange={setAiModel} id="kw-model" />
      </div>

      <form onSubmit={(e) => void handleSearch(e)} className="studio-surface rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6">
            <label htmlFor="kw-topic" className="block text-xs text-[#85869D] mb-1.5">
              Topik / Ide Konten (opsional jika upload video)
            </label>
            <input
              id="kw-topic"
              type="text"
              maxLength={800}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Contoh: resep kopi susu gula aren rumahan ala kafe..."
              className="w-full h-11 px-4 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="kw-platform" className="block text-xs text-[#85869D] mb-1.5">
              Platform Target
            </label>
            <select
              id="kw-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p} className="bg-[#121421]">
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={loading || processingFile}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              {loading ? 'Mencari...' : 'Cari Keyword'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#090A12] hover:bg-[#171A2B] border border-dashed border-white/20 text-xs text-[#C8C7DA] cursor-pointer"
          >
            <UploadCloud className="w-4 h-4 text-[#9370FF]" />
            {processingFile ? 'Memproses video...' : 'Upload Video / Gambar Konten'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files)}
          />
          {frames.length > 0 && (
            <div className="flex items-center gap-2">
              {frames.map((f, i) => (
                <img key={i} src={f.previewUrl} alt={f.label} className="w-12 h-8 object-cover rounded border border-white/15" />
              ))}
              <button
                type="button"
                onClick={() => {
                  setFrames([]);
                  setSourceType('text');
                }}
                className="text-xs text-rose-400 hover:underline cursor-pointer inline-flex items-center gap-0.5"
              >
                <X className="w-3 h-3" /> Hapus
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {loading && !result && (
        <div className="studio-surface rounded-2xl p-6 space-y-4 animate-pulse">
          <div className="h-6 w-1/3 bg-white/[0.06] rounded" />
          <div className="h-24 bg-white/[0.04] rounded-xl" />
          <div className="h-24 bg-white/[0.04] rounded-xl" />
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <section className="studio-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div className="min-w-0">
                <p className="text-xs text-[#85869D]">
                  {result.dataSourceLabel} · {new Date(result.fetchedAt).toLocaleDateString('id-ID')}
                </p>
                <h2 className="font-display text-lg font-semibold text-[#F2F1FA] mt-1">
                  {result.topicSummary}
                </h2>
                <p className="text-xs text-[#C8C7DA] mt-1">
                  Intent pencarian: <span className="text-[#D77CFF]">{result.searchIntent}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9370FF]/18 hover:bg-[#9370FF]/28 border border-[#9370FF]/35 text-xs font-medium text-[#F2F1FA] cursor-pointer shrink-0"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Simpan Riset
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#F2F1FA]">Keyword Utama</h3>
                  <button
                    type="button"
                    onClick={() => void copyText('primary', result.primaryKeywords.join(', '))}
                    className="inline-flex items-center gap-1 text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'primary' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin
                  </button>
                </div>
                <p className="text-sm text-[#E5E4F0] leading-relaxed bg-[#090A12] border border-white/[0.06] rounded-xl p-3.5">
                  {result.primaryKeywords.join(' · ')}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#F2F1FA]">Keyword Long-Tail</h3>
                  <button
                    type="button"
                    onClick={() => void copyText('long', result.longTailKeywords.join('\n'))}
                    className="inline-flex items-center gap-1 text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'long' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin
                  </button>
                </div>
                <ul className="text-xs text-[#C8C7DA] space-y-1 bg-[#090A12] border border-white/[0.06] rounded-xl p-3.5 list-disc pl-6">
                  {result.longTailKeywords.map((kw, i) => (
                    <li key={i}>{kw}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-white/[0.06]">
              <div>
                <h3 className="text-xs font-semibold text-[#F2F1FA] mb-2">Ide Judul</h3>
                <ul className="space-y-1.5 text-xs text-[#E5E4F0] list-disc pl-4 leading-relaxed">
                  {result.titleSuggestions.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#F2F1FA] mb-2">Celah Konten (Content Gap)</h3>
                <ul className="space-y-1.5 text-xs text-[#C8C7DA] list-disc pl-4 leading-relaxed">
                  {result.contentGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-white/[0.06]">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-semibold text-[#F2F1FA]">Hashtag</h3>
                  <button
                    type="button"
                    onClick={() => void copyText('hash', result.hashtagSuggestions.join(' '))}
                    className="text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'hash' ? 'Disalin' : 'Salin'}
                  </button>
                </div>
                <p className="text-xs text-[#D77CFF] leading-relaxed">
                  {result.hashtagSuggestions.join(' ')}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-semibold text-[#F2F1FA]">Tag Video</h3>
                  <button
                    type="button"
                    onClick={() => void copyText('tags', result.tags.join(', '))}
                    className="text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'tags' ? 'Disalin' : 'Salin'}
                  </button>
                </div>
                <p className="text-xs text-[#C8C7DA] leading-relaxed">
                  {result.tags.join(', ')}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06]">
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-semibold text-[#F2F1FA]">Draft Deskripsi Siap Pakai</h3>
                <button
                  type="button"
                  onClick={() => void copyText('desc', result.descriptionDraft)}
                  className="text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                >
                  {copiedKey === 'desc' ? 'Disalin' : 'Salin'}
                </button>
              </div>
              <p className="text-sm text-[#E5E4F0] bg-[#090A12] border border-white/[0.06] rounded-xl p-3.5 leading-relaxed whitespace-pre-wrap">
                {result.descriptionDraft}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#85869D] pt-3 border-t border-white/[0.06]">
              <p>
                <span className="text-[#F2F1FA] font-medium block mb-0.5">Ringkasan Tren</span>
                {result.trendSummary}
              </p>
              <p>
                <span className="text-[#F2F1FA] font-medium block mb-0.5">Estimasi Persaingan</span>
                {result.competitionNote}
              </p>
            </div>

            {result.sources.length > 0 && (
              <div className="pt-3 border-t border-white/[0.06]">
                <h3 className="text-xs font-semibold text-[#F2F1FA] mb-2">Sumber Web Grounding</h3>
                <ul className="space-y-1.5">
                  {result.sources.map((src, i) => (
                    <li key={i}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[#9370FF] hover:text-[#D77CFF] hover:underline break-all"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        {src.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
