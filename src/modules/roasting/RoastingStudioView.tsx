import { useState } from 'react';
import { Flame, BookmarkPlus, Copy, Check, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { requestRoast, type RoastResponse } from '../../lib/api';
import { ModelSelector } from '../../components/ModelSelector';
import type { FreeModelId } from '../../types/studio';

const TARGETS = [
  { id: 'narasi', label: 'Narasi' },
  { id: 'hook', label: 'Hook' },
  { id: 'judul', label: 'Judul' },
  { id: 'thumbnail', label: 'Thumbnail' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'video', label: 'Konsep Video' },
  { id: 'visual', label: 'Kualitas Visual' },
  { id: 'pacing', label: 'Pacing' },
  { id: 'cta', label: 'CTA' },
  { id: 'retention', label: 'Potensi Retensi' },
] as const;

type RoastTarget = (typeof TARGETS)[number]['id'];

const SEVERITY_MAP = {
  ringan: { label: 'Ringan', color: 'text-emerald-400' },
  sedang: { label: 'Sedang', color: 'text-amber-400' },
  berat: { label: 'Berat', color: 'text-orange-400' },
  kritis: { label: 'Kritis', color: 'text-rose-400' },
};

export function RoastingStudioView() {
  const { syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();

  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [targetType, setTargetType] = useState<RoastTarget>('hook');
  const [mode, setMode] = useState<'brutal' | 'professional'>('brutal');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RoastResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRoast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim().length < 5) {
      setError('Masukkan minimal 5 karakter karya untuk dinilai.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await requestRoast({
        content: content.trim(),
        targetType,
        mode,
        aiModel,
      });

      setResult(res);
      await logActivity({
        action: mode === 'brutal' ? 'Brutal Roast' : 'Professional Roast',
        module: 'Roasting Studio',
        summary: `Evaluasi ${targetType} — keparahan ${res.severity}`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Roasting selesai', `Tingkat masalah: ${SEVERITY_MAP[res.severity].label}`, 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan roasting.');
    } finally {
      setLoading(false);
    }
  };

  const buildText = () => {
    if (!result) return '';
    return [
      `${result.headline} (${result.severity.toUpperCase()})`,
      result.roastSummary,
      '',
      ...result.issues.map(
        (iss, i) =>
          `${i + 1}. ${iss.title}\nAlasan: ${iss.whyBad}\nDampak: ${iss.audienceImpact}\nSolusi: ${iss.fix}\nContoh: ${iss.example}`,
      ),
      '',
      `Perbaikan Cepat: ${result.quickWin}`,
    ].join('\n');
  };

  const handleCopy = async () => {
    const text = buildText();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    pushToast('Hasil roasting disalin', undefined, 'info');
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSave = async () => {
    if (!result) return;
    await createItem({
      title: `Roast (${mode}) · ${result.headline}`.slice(0, 120),
      content: buildText(),
      category: 'roast',
      folder: 'Roasting Studio',
      tags: [mode, targetType, result.severity],
      isFavorite: false,
      sourceModule: 'Roasting Studio',
      modelUsed: result.model,
      notes: content.slice(0, 200),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Roasting Studio
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Evaluasi jujur dan tajam khusus pada karya Anda, lengkap dengan solusi dan contoh perbaikan.
          </p>
        </div>
        <ModelSelector value={aiModel} onChange={setAiModel} id="roast-model" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={(e) => void handleRoast(e)} className="xl:col-span-5 studio-surface rounded-2xl p-6 space-y-5">
          <div>
            <span className="block text-xs text-[#85869D] mb-2">Pilih Mode Kritik</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#090A12] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setMode('brutal')}
                className={`py-2 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'brutal'
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/35'
                    : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
                }`}
              >
                Brutal Roast
              </button>
              <button
                type="button"
                onClick={() => setMode('professional')}
                className={`py-2 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'professional'
                    ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                    : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
                }`}
              >
                Professional Roast
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="roast-target" className="block text-xs text-[#85869D] mb-1.5">
              Yang Ingin Di-Roast
            </label>
            <select
              id="roast-target"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as RoastTarget)}
              className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
            >
              {TARGETS.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#121421]">
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="roast-content" className="block text-xs text-[#85869D] mb-1.5">
              Tempel Judul, Hook, Narasi, atau Konsep Thumbnail
            </label>
            <textarea
              id="roast-content"
              rows={6}
              maxLength={10000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Contoh judul: Tutorial Cara Edit Video Keren Untuk Pemula Terbaru 2026..."
              className="w-full p-3.5 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 ${
              mode === 'brutal' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-[#9370FF] hover:bg-[#825CEB]'
            }`}
          >
            <Flame className="w-4 h-4" />
            {loading ? 'Sedang mengkritik...' : mode === 'brutal' ? 'Mulai Brutal Roast' : 'Mulai Evaluasi Tegas'}
          </button>
        </form>

        <section className="xl:col-span-7 studio-surface rounded-2xl p-6 min-h-[400px]">
          {!result && !loading ? (
            <div className="min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <Flame className="w-9 h-9 text-[#62647A] mb-3" />
              <p className="font-display text-base font-semibold text-[#F2F1FA]">
                Siap dikritik jujur?
              </p>
              <p className="text-xs text-[#85869D] mt-1.5 max-w-sm leading-relaxed">
                Tempel karya Anda di samping untuk melihat kelemahan utama, dampaknya ke penonton,
                dan contoh perbaikan langsung.
              </p>
            </div>
          ) : loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-3/4 bg-white/[0.06] rounded" />
              <div className="h-20 bg-white/[0.04] rounded-xl" />
              <div className="h-32 bg-white/[0.04] rounded-xl" />
            </div>
          ) : result ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div className="min-w-0">
                  <p className="text-xs text-[#85869D] mb-1">
                    Tingkat Keparahan:{' '}
                    <span className={`font-semibold ${SEVERITY_MAP[result.severity].color}`}>
                      {SEVERITY_MAP[result.severity].label}
                    </span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono">{result.model}</span>
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#F2F1FA]">
                    {result.headline}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9370FF]/18 hover:bg-[#9370FF]/28 border border-[#9370FF]/35 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Simpan
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#E5E4F0] leading-relaxed">{result.roastSummary}</p>

              <div className="divide-y divide-white/[0.06]">
                {result.issues.map((issue, idx) => (
                  <div key={idx} className="py-4 first:pt-2 space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2F1FA]">
                      {idx + 1}. {issue.title}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
                      <p className="text-[#C8C7DA]">
                        <span className="text-[#85869D] block mb-0.5">Kenapa kurang kuat:</span>
                        {issue.whyBad}
                      </p>
                      <p className="text-[#C8C7DA]">
                        <span className="text-[#85869D] block mb-0.5">Dampak ke penonton:</span>
                        {issue.audienceImpact}
                      </p>
                      <p className="text-[#C8C7DA]">
                        <span className="text-[#85869D] block mb-0.5">Solusi konkret:</span>
                        {issue.fix}
                      </p>
                      <p className="text-emerald-300/95">
                        <span className="text-[#85869D] block mb-0.5">Contoh perbaikan:</span>
                        &ldquo;{issue.example}&rdquo;
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#090A12] border border-[#9370FF]/25">
                <p className="text-xs text-[#D77CFF] font-medium mb-1">Langkah Perbaikan Tercepat</p>
                <p className="text-sm text-[#F2F1FA] leading-relaxed">{result.quickWin}</p>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
