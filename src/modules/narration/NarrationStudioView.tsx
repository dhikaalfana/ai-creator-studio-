import { useState } from 'react';
import {
  Copy,
  Check,
  BookmarkPlus,
  AlertCircle,
  RefreshCw,
  ArrowLeftRight,
  PenTool,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import {
  requestGenerateNarration,
  requestAnalyzeNarration,
  type AnalyzeNarrationResponse,
} from '../../lib/api';
import { ModelSelector } from '../../components/ModelSelector';
import {
  NARRATION_GENRES,
  NARRATION_TONES,
  NARRATION_EMOTIONS,
  NARRATION_PLATFORMS,
  NARRATION_STRUCTURES,
  type FreeModelId,
} from '../../types/studio';

const METRIC_LABELS: Array<{ key: keyof AnalyzeNarrationResponse['scores']; label: string }> = [
  { key: 'hookStrength', label: 'Hook Strength' },
  { key: 'storytellingQuality', label: 'Storytelling Quality' },
  { key: 'retentionPotential', label: 'Audience Retention' },
  { key: 'emotionalImpact', label: 'Emotional Impact' },
  { key: 'naturalLanguage', label: 'Natural Language' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'pacing', label: 'Pacing' },
  { key: 'ctaEffectiveness', label: 'CTA Effectiveness' },
  { key: 'originalityEstimate', label: 'Originality Estimate' },
];

export function NarrationStudioView() {
  const { profile, syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();

  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [idea, setIdea] = useState('');
  const [genre, setGenre] = useState<string>(NARRATION_GENRES[0]);
  const [duration, setDuration] = useState('60 detik');
  const [wordCount, setWordCount] = useState(160);
  const [tone, setTone] = useState<string>(profile?.preferredTone || NARRATION_TONES[0]);
  const [emotion, setEmotion] = useState<string>(NARRATION_EMOTIONS[0]);
  const [audience, setAudience] = useState('Umum / Gen Z & Milenial');
  const [platform, setPlatform] = useState<string>(NARRATION_PLATFORMS[0]);
  const [structures, setStructures] = useState<string[]>([
    'Strong Hook',
    'Conflict',
    'Development',
    'Twist atau Solusi',
    'CTA',
  ]);

  const [title, setTitle] = useState('');
  const [script, setScript] = useState('');
  const [previousScript, setPreviousScript] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [analysis, setAnalysis] = useState<AnalyzeNarrationResponse | null>(null);

  const [generating, setGenerating] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const toggleStructure = (item: string) => {
    setStructures((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item],
    );
  };

  const runAnalysis = async (targetScript: string) => {
    if (targetScript.trim().length < 15) return;
    setAnalyzing(true);
    try {
      const res = await requestAnalyzeNarration({
        script: targetScript.trim(),
        genre,
        platform,
        aiModel,
      });
      setAnalysis(res);
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
    } catch (err) {
      pushToast(
        'Analisis otomatis tertunda',
        err instanceof Error ? err.message : 'Klik Analisis Ulang.',
        'warning',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerate = async (revisionInstruction?: string) => {
    const isRevision = Boolean(revisionInstruction && script.trim());
    if (!isRevision && idea.trim().length < 4) {
      setError('Tuliskan ide atau topik narasi minimal 4 karakter.');
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      if (isRevision && script.trim()) {
        setPreviousScript(script);
      }

      const res = await requestGenerateNarration({
        idea: idea.trim() || title || 'Revisi narasi',
        genre,
        duration,
        wordCount,
        tone,
        emotion,
        audience,
        platform,
        structures: structures.length > 0 ? structures : ['Strong Hook', 'CTA'],
        existingScript: isRevision ? script : undefined,
        revisionInstruction,
        aiModel,
      });

      setTitle(res.title);
      setScript(res.script);
      setCompareMode(false);

      await logActivity({
        action: isRevision ? 'Revisi Narasi' : 'Buat Narasi AI',
        module: 'Narasi Studio',
        summary: `"${res.title}" (${res.estimatedWords} kata)`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });

      pushToast(
        isRevision ? 'Narasi diperbarui' : 'Narasi selesai dibuat',
        'Skrip siap dipakai. Menjalankan analisis kualitas...',
        'success',
      );

      // Show generated script immediately; run analysis in parallel without blocking the user
      setGenerating(false);
      void runAnalysis(res.script);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat narasi.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!script) return;
    await navigator.clipboard.writeText(script);
    setCopied(true);
    pushToast('Narasi disalin', undefined, 'info');
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSave = async () => {
    if (!script.trim()) return;
    await createItem({
      title: (title || idea || 'Narasi AI').slice(0, 120),
      content: script,
      category: 'narration',
      folder: platform,
      tags: [genre, emotion, platform],
      isFavorite: false,
      sourceModule: 'Narasi & Analisis',
      modelUsed: aiModel,
      notes: analysis ? `Skor estimasi AI: ${analysis.overallScore}/100 (${analysis.estimatedReadDuration})` : '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Narasi & Analisis
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Tulis narasi natural Bahasa Indonesia lalu dapatkan evaluasi otomatis dan tombol revisi instan.
          </p>
        </div>
        <ModelSelector value={aiModel} onChange={setAiModel} id="nar-model" />
      </div>

      {/* Generator Controls */}
      <section className="studio-surface rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <label htmlFor="nar-idea" className="block text-xs text-[#85869D] mb-1.5">
                Ide Cerita / Topik Narasi
              </label>
              <textarea
                id="nar-idea"
                rows={3}
                maxLength={2000}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Contoh: Kisah nyata seorang nelayan yang mendengar suara ketukan di lambung perahunya jam 3 pagi..."
                className="w-full p-3.5 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
              />
            </div>

            <div>
              <span className="block text-xs text-[#85869D] mb-2">Struktur Narasi</span>
              <div className="flex flex-wrap gap-1.5">
                {NARRATION_STRUCTURES.map((st) => {
                  const active = structures.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleStructure(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                          : 'bg-[#090A12] text-[#85869D] border border-white/10 hover:text-[#F2F1FA]'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 content-start">
            <div>
              <label htmlFor="nar-genre" className="block text-xs text-[#85869D] mb-1">
                Genre
              </label>
              <select
                id="nar-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {NARRATION_GENRES.map((g) => (
                  <option key={g} value={g} className="bg-[#121421]">{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nar-platform" className="block text-xs text-[#85869D] mb-1">
                Platform
              </label>
              <select
                id="nar-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {NARRATION_PLATFORMS.map((p) => (
                  <option key={p} value={p} className="bg-[#121421]">{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nar-tone" className="block text-xs text-[#85869D] mb-1">
                Gaya Bahasa
              </label>
              <select
                id="nar-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {NARRATION_TONES.map((t) => (
                  <option key={t} value={t} className="bg-[#121421]">{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nar-emotion" className="block text-xs text-[#85869D] mb-1">
                Emosi
              </label>
              <select
                id="nar-emotion"
                value={emotion}
                onChange={(e) => setEmotion(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              >
                {NARRATION_EMOTIONS.map((em) => (
                  <option key={em} value={em} className="bg-[#121421]">{em}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nar-duration" className="block text-xs text-[#85869D] mb-1">
                Durasi Target
              </label>
              <input
                id="nar-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="nar-words" className="block text-xs text-[#85869D] mb-1">
                Target Kata
              </label>
              <input
                id="nar-words"
                type="number"
                min={40}
                max={2000}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value) || 150)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] tabular-nums focus:border-[#9370FF] focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="nar-audience" className="block text-xs text-[#85869D] mb-1">
                Target Penonton
              </label>
              <input
                id="nar-audience"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
          <p className="text-xs text-[#62647A]">
            Analisis kualitas akan berjalan otomatis tepat setelah naskah selesai dibuat.
          </p>
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <PenTool className="w-4 h-4" />
            {generating ? 'Menulis narasi...' : 'Buat Narasi + Analisis'}
          </button>
        </div>
      </section>

      {/* Editable Script Output */}
      {script && (
        <section className="studio-surface rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Judul narasi"
                className="w-full bg-transparent font-display text-lg font-semibold text-[#F2F1FA] focus:outline-none"
              />
              <p className="text-xs text-[#85869D] mt-0.5 tabular-nums">
                {script.trim().split(/\s+/).filter(Boolean).length} kata
                {analysis ? ` · Estimasi baca ${analysis.estimatedReadDuration}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {previousScript && (
                <button
                  type="button"
                  onClick={() => setCompareMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  {compareMode ? 'Tutup Perbandingan' : 'Bandingkan Versi'}
                </button>
              )}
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

          {compareMode && previousScript ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-[#85869D] mb-1.5">Versi Sebelumnya</p>
                <div className="p-4 rounded-xl bg-[#090A12] border border-white/[0.06] text-sm text-[#85869D] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {previousScript}
                </div>
              </div>
              <div>
                <p className="text-xs text-[#D77CFF] mb-1.5">Versi Terbaru</p>
                <div className="p-4 rounded-xl bg-[#090A12] border border-[#9370FF]/25 text-sm text-[#F2F1FA] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {script}
                </div>
              </div>
            </div>
          ) : (
            <textarea
              rows={8}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full p-4 rounded-xl bg-[#090A12] border border-white/[0.08] text-sm text-[#F2F1FA] leading-relaxed focus:border-[#9370FF] focus:outline-none resize-y"
            />
          )}

          {/* Quick Revision Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
            <span className="text-xs text-[#85869D] mr-1">Revisi cepat:</span>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate('Tingkatkan keseluruhan alur, ritme bahasa agar lebih natural, dan emosi cerita.')}
              className="px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs text-[#F2F1FA] cursor-pointer disabled:opacity-50"
            >
              Perbaiki Narasi
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate('Tulis ulang bagian tengah yang terasa datar atau berpotensi membosankan agar lebih menegangkan dan dinamis.')}
              className="px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs text-[#F2F1FA] cursor-pointer disabled:opacity-50"
            >
              Tulis Ulang Bagian Lemah
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate('Buat ulang 2 kalimat pembuka (hook) yang jauh lebih kuat dan membuat penonton berhenti scroll.')}
              className="px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs text-[#F2F1FA] cursor-pointer disabled:opacity-50"
            >
              Buat Hook Lebih Kuat
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate('Ganti bagian penutup / CTA agar terasa natural, memancing komentar, dan tidak terdengar memaksa.')}
              className="px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs text-[#F2F1FA] cursor-pointer disabled:opacity-50"
            >
              Buat Ulang CTA
            </button>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => void runAnalysis(script)}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
              {analyzing ? 'Menganalisis...' : 'Analisis Ulang'}
            </button>
          </div>
        </section>
      )}

      {/* Auto Narration Analyzer */}
      {(analyzing || analysis) && (
        <section className="studio-surface rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-white/[0.06]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F2F1FA]">
                Hasil Analisis Narasi
              </h2>
              <p className="text-xs text-[#85869D] mt-1">
                {analysis?.disclaimer || 'Menghitung estimasi kekuatan naskah...'}
              </p>
            </div>
            {analysis && (
              <div className="text-left sm:text-right shrink-0">
                <p className="text-xs text-[#85869D]">Skor Keseluruhan</p>
                <p className="font-display text-4xl font-semibold text-[#F2F1FA] tabular-nums">
                  {analysis.overallScore}
                  <span className="text-base text-[#85869D] font-normal">/100</span>
                </p>
              </div>
            )}
          </div>

          {analyzing && !analysis ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 bg-white/[0.04] rounded-lg" />
              ))}
            </div>
          ) : analysis ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
                {METRIC_LABELS.map((m) => {
                  const val = analysis.scores[m.key] ?? 0;
                  return (
                    <div key={m.key}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-[#C8C7DA]">{m.label}</span>
                        <span className="font-mono tabular-nums text-[#F2F1FA] font-medium">
                          {val}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#9370FF] transition-all"
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/[0.06]">
                <div>
                  <h3 className="text-xs font-semibold text-emerald-400 mb-2">Kelebihan</h3>
                  <ul className="space-y-1.5 text-xs text-[#C8C7DA] list-disc pl-4 leading-relaxed">
                    {analysis.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-amber-400 mb-2">Kekurangan</h3>
                  <ul className="space-y-1.5 text-xs text-[#C8C7DA] list-disc pl-4 leading-relaxed">
                    {analysis.weaknesses.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {analysis.weakLines.length > 0 && (
                <div className="pt-4 border-t border-white/[0.06]">
                  <h3 className="text-xs font-semibold text-[#F2F1FA] mb-2.5">
                    Kalimat yang Perlu Dipertajam
                  </h3>
                  <div className="divide-y divide-white/[0.06]">
                    {analysis.weakLines.map((wl, i) => (
                      <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-xs text-[#F2F1FA] italic">&ldquo;{wl.line}&rdquo;</p>
                        <p className="text-xs text-[#85869D] mt-0.5">{wl.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/[0.06]">
                <div>
                  <h3 className="text-xs font-semibold text-[#F2F1FA] mb-2">
                    Berpotensi Membuat Bosan
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#C8C7DA] list-disc pl-4 leading-relaxed">
                    {analysis.boringRiskSections.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#D77CFF] mb-2">Rekomendasi Perbaikan</h3>
                  <ul className="space-y-1.5 text-xs text-[#C8C7DA] list-disc pl-4 leading-relaxed">
                    {analysis.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : null}
        </section>
      )}
    </div>
  );
}
