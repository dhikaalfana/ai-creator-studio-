import { useState } from 'react';
import { Copy, Check, BookmarkPlus, AlertCircle, Wand2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { requestEnhancePrompt, type EnhancePromptResponse } from '../../lib/api';
import { ModelSelector } from '../../components/ModelSelector';
import { VISUAL_STYLES, TARGET_GENERATORS, type FreeModelId } from '../../types/studio';

const FOCUS_OPTIONS = [
  'Struktur Prompt',
  'Detail Visual',
  'Konsistensi Karakter',
  'Pencahayaan',
  'Komposisi',
  'Arah Kamera',
] as const;

export function PromptEnhancerView() {
  const { profile, syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();

  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<string>(profile?.preferredStyle || 'Realistic Cinematic');
  const [targetGenerator, setTargetGenerator] = useState<string>(TARGET_GENERATORS[0]);
  const [focuses, setFocuses] = useState<string[]>(['Detail Visual', 'Pencahayaan', 'Arah Kamera']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EnhancePromptResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toggleFocus = (item: string) => {
    setFocuses((prev) =>
      prev.includes(item) ? prev.filter((f) => f !== item) : [...prev, item],
    );
  };

  const handleEnhance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 4) {
      setError('Masukkan prompt awal minimal 4 karakter.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await requestEnhancePrompt({
        prompt: prompt.trim(),
        style,
        targetGenerator,
        focuses: focuses.length > 0 ? focuses : ['Detail Visual'],
        aiModel,
      });

      setResult(res);
      await logActivity({
        action: 'Tingkatkan Prompt',
        module: 'Prompt Enhancer',
        summary: `Upgrade prompt untuk ${targetGenerator} (${style})`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Prompt ditingkatkan', 'Versi utama dan alternatif siap dipakai.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal meningkatkan prompt.');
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

  const savePrompt = async (label: string, text: string) => {
    await createItem({
      title: `Enhanced · ${label}`.slice(0, 120),
      content: text,
      category: 'prompt',
      folder: 'Prompt Enhancer',
      tags: [style, targetGenerator],
      isFavorite: false,
      sourceModule: 'Prompt Enhancer',
      modelUsed: result?.model || aiModel,
      notes: `Asli: ${prompt.slice(0, 160)}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Prompt Enhancer
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Sempurnakan prompt sederhana menjadi arahan visual tajam beserta 3 versi alternatif.
          </p>
        </div>
        <ModelSelector value={aiModel} onChange={setAiModel} id="pe-model" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={(e) => void handleEnhance(e)} className="xl:col-span-5 studio-surface rounded-2xl p-6 space-y-5">
          <div>
            <label htmlFor="pe-input" className="block text-xs text-[#85869D] mb-1.5">
              Prompt Awal Anda
            </label>
            <textarea
              id="pe-input"
              rows={5}
              maxLength={4000}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Ksatria berjalan di hutan berkabut saat malam hari sambil membawa lentera..."
              className="w-full p-3.5 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pe-style" className="block text-xs text-[#85869D] mb-1.5">
                Gaya Visual
              </label>
              <select
                id="pe-style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {VISUAL_STYLES.map((s) => (
                  <option key={s} value={s} className="bg-[#121421]">
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pe-target" className="block text-xs text-[#85869D] mb-1.5">
                Optimasi Untuk
              </label>
              <select
                id="pe-target"
                value={targetGenerator}
                onChange={(e) => setTargetGenerator(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {TARGET_GENERATORS.map((g) => (
                  <option key={g} value={g} className="bg-[#121421]">
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs text-[#85869D] mb-2">Fokus Peningkatan</span>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_OPTIONS.map((opt) => {
                const active = focuses.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleFocus(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                        : 'bg-[#090A12] text-[#85869D] border border-white/10 hover:text-[#F2F1FA]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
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
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <Wand2 className="w-4 h-4" />
            {loading ? 'Menyempurnakan...' : 'Tingkatkan Prompt'}
          </button>
        </form>

        <section className="xl:col-span-7 studio-surface rounded-2xl p-6 min-h-[400px]">
          {!result && !loading ? (
            <div className="min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <Wand2 className="w-9 h-9 text-[#62647A] mb-3" />
              <p className="font-display text-base font-semibold text-[#F2F1FA]">
                Prompt hasil optimasi tampil di sini
              </p>
              <p className="text-xs text-[#85869D] mt-1.5 max-w-sm">
                Tulis ide singkat Anda, lalu biarkan AI menambahkan detail pencahayaan, lensa, dan
                variasi suasana.
              </p>
            </div>
          ) : loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-28 bg-white/[0.04] rounded-xl" />
              <div className="h-20 bg-white/[0.04] rounded-xl" />
              <div className="h-24 bg-white/[0.04] rounded-xl" />
            </div>
          ) : result ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06] text-xs text-[#85869D]">
                <span>
                  <span className="text-[#D77CFF] font-medium">Versi Utama</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono">{result.model}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{result.estimatedTokens} token</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('main', result.enhancedPrompt)}
                    className="inline-flex items-center gap-1 text-xs text-[#F2F1FA] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'main' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin
                  </button>
                  <button
                    type="button"
                    onClick={() => void savePrompt(prompt.slice(0, 40), `${result.enhancedPrompt}\n\nNegative:\n${result.negativePrompt}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9370FF]/18 hover:bg-[#9370FF]/28 border border-[#9370FF]/35 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Simpan
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#090A12] border border-white/[0.08] text-sm text-[#F2F1FA] leading-relaxed whitespace-pre-wrap">
                {result.enhancedPrompt}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs text-[#85869D] mb-1.5">Negative Prompt</span>
                  <p className="p-3 rounded-xl bg-[#090A12] border border-white/[0.06] text-xs text-[#C8C7DA] leading-relaxed">
                    {result.negativePrompt}
                  </p>
                </div>
                <div>
                  <span className="block text-xs text-[#85869D] mb-1.5">Yang Ditingkatkan</span>
                  <ul className="space-y-1 text-xs text-[#C8C7DA] leading-relaxed list-disc pl-4">
                    {result.improvements.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {result.alternatives.length > 0 && (
                <div className="pt-4 border-t border-white/[0.06]">
                  <h3 className="text-xs font-medium text-[#85869D] mb-3">Versi Alternatif</h3>
                  <div className="divide-y divide-white/[0.06]">
                    {result.alternatives.map((alt, i) => (
                      <div key={i} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F2F1FA]">{alt.label}</span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => void copyText(`alt-${i}`, alt.prompt)}
                              className="text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                            >
                              {copiedKey === `alt-${i}` ? 'Disalin' : 'Salin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void savePrompt(alt.label, alt.prompt)}
                              className="text-xs text-[#85869D] hover:text-[#F2F1FA] cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-[#C8C7DA] leading-relaxed">{alt.prompt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
