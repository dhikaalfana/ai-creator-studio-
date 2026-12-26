import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Users,
  Download,
  BookmarkPlus,
  Plus,
  Trash2,
  UploadCloud,
  X,
  AlertCircle,
  Subtitles,
  Play,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import {
  requestSingleTts,
  requestPodcastScript,
  requestPodcastRender,
  type PodcastSpeakerInput,
  type PodcastLineItem,
} from '../../lib/api';
import {
  base64ToAudioUrl,
  formatSrtFromLines,
  processMediaFiles,
  type EncodedFrame,
} from '../../lib/media';
import { ModelSelector } from '../../components/ModelSelector';
import {
  VOICE_PRESETS,
  VOICE_EMOTIONS,
  type FreeModelId,
  type VoiceId,
} from '../../types/studio';

type StudioTab = 'single' | 'podcast';

const DEFAULT_SPEAKERS: PodcastSpeakerInput[] = [
  {
    name: 'Raka',
    voice: 'Puck',
    persona: 'Host santai, ceplas-ceplos, hangat kayak teman nongkrong',
  },
  {
    name: 'Nadia',
    voice: 'Kore',
    persona: 'Co-host cerdas, antusias, suka nanya hal kritis yang relate',
  },
];

export function VoiceStudioView() {
  const { syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<StudioTab>('single');

  // Single Voice Over state
  const [singleText, setSingleText] = useState('');
  const [singleVoice, setSingleVoice] = useState<VoiceId>('Puck');
  const [singleEmotion, setSingleEmotion] = useState<string>(VOICE_EMOTIONS[0].id);
  const [singleCustomStyle, setSingleCustomStyle] = useState('');
  const [ttsModel, setTtsModel] = useState<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'>(
    'gemini-3.8-flash-tts',
  );
  const [singleLoading, setSingleLoading] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);
  const [singleAudioUrl, setSingleAudioUrl] = useState<string | null>(null);
  const [singleAudioMeta, setSingleAudioMeta] = useState<{ voice: VoiceId; model: string } | null>(null);

  // Podcast multi-character state
  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [podcastTopic, setPodcastTopic] = useState('');
  const [podcastVibe, setPodcastVibe] = useState(
    'Obrolan akrab antar rekan kerja/teman dekat, santai, natural, sesekali ketawa ringan',
  );
  const [podcastTurns, setPodcastTurns] = useState(8);
  const [pauseMs, setPauseMs] = useState(240);
  const [speakers, setSpeakers] = useState<PodcastSpeakerInput[]>(DEFAULT_SPEAKERS);
  const [lines, setLines] = useState<PodcastLineItem[]>([
    {
      speaker: 'Raka',
      text: 'Eh Nad, jujur ya, kemarin gue baru sadar ternyata bikin konten tuh nggak harus ribet banget. <breath> Asal obrolannya kerasa hidup.',
      style: 'Santai, hangat, seperti ngobrol dengan rekan',
    },
    {
      speaker: 'Nadia',
      text: 'Bener banget! <laugh> Penonton tuh sekarang gampang banget bedain mana suara kaku sama mana yang beneran kayak temen sendiri lagi cerita.',
      style: 'Antusias, ramah, mengalir natural',
    },
  ]);
  const [podcastTitle, setPodcastTitle] = useState('Obrolan Santai Studio');
  const [podcastFrames, setPodcastFrames] = useState<EncodedFrame[]>([]);
  const [processingVideo, setProcessingVideo] = useState(false);
  const [generatingScript, setGeneratingScript] = useState(false);
  const [renderingPodcast, setRenderingPodcast] = useState(false);
  const [podcastError, setPodcastError] = useState<string | null>(null);
  const [podcastAudioUrl, setPodcastAudioUrl] = useState<string | null>(null);
  const [podcastAudioMeta, setPodcastAudioMeta] = useState<{ speakersCount: number; model: string } | null>(null);

  // Cleanup blob URLs on unmount or replace
  useEffect(() => {
    return () => {
      if (singleAudioUrl) URL.revokeObjectURL(singleAudioUrl);
    };
  }, [singleAudioUrl]);

  useEffect(() => {
    return () => {
      if (podcastAudioUrl) URL.revokeObjectURL(podcastAudioUrl);
    };
  }, [podcastAudioUrl]);

  // ---------- Single Voice Over Handlers ----------
  const handleRenderSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (singleText.trim().length < 2) {
      setSingleError('Tuliskan teks narasi yang ingin diubah menjadi suara.');
      return;
    }

    setSingleError(null);
    setSingleLoading(true);
    try {
      const presetEmotion =
        VOICE_EMOTIONS.find((em) => em.id === singleEmotion)?.style || VOICE_EMOTIONS[0].style;
      const finalStyle = singleCustomStyle.trim()
        ? `${presetEmotion}. ${singleCustomStyle.trim()}`
        : presetEmotion;

      const res = await requestSingleTts({
        text: singleText.trim(),
        voice: singleVoice,
        style: finalStyle,
        ttsModel,
      });

      if (singleAudioUrl) URL.revokeObjectURL(singleAudioUrl);
      const nextUrl = base64ToAudioUrl(res.audioBase64, res.mimeType || 'audio/wav');
      setSingleAudioUrl(nextUrl);
      setSingleAudioMeta({ voice: singleVoice, model: res.model });

      await logActivity({
        action: 'Render Voice Over',
        module: 'Voice & Podcast',
        summary: `Suara ${singleVoice} (${singleText.slice(0, 60)})`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalAudios: computedStats.totalAudios + 1,
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Voice over siap diputar', `Karakter suara: ${singleVoice}`, 'success');
    } catch (err) {
      setSingleError(err instanceof Error ? err.message : 'Gagal membuat suara AI.');
    } finally {
      setSingleLoading(false);
    }
  };

  const handleSaveSingleScript = async () => {
    if (!singleText.trim()) return;
    await createItem({
      title: `Voice Over · ${singleVoice}`.slice(0, 120),
      content: singleText.trim(),
      category: 'audio',
      folder: 'Voice Over',
      tags: ['tts', singleVoice, singleEmotion],
      isFavorite: false,
      sourceModule: 'Voice & Podcast',
      modelUsed: singleAudioMeta?.model || ttsModel,
      notes: `Gaya: ${singleCustomStyle || VOICE_EMOTIONS.find((e) => e.id === singleEmotion)?.label || 'Natural'}`,
    });
  };

  // ---------- Podcast Handlers ----------
  const handleAddSpeaker = () => {
    if (speakers.length >= 4) return;
    const usedVoices = new Set(speakers.map((s) => s.voice));
    const nextVoice =
      VOICE_PRESETS.find((v) => !usedVoices.has(v.id))?.id || VOICE_PRESETS[speakers.length % VOICE_PRESETS.length].id;
    const fallbackNames = ['Raka', 'Nadia', 'Bima', 'Sinta'];
    const nextName = fallbackNames[speakers.length] || `Karakter ${speakers.length + 1}`;
    setSpeakers((prev) => [
      ...prev,
      { name: nextName, voice: nextVoice, persona: 'Santai, ekspresif, suka menanggapi obrolan' },
    ]);
  };

  const handleUpdateSpeaker = (idx: number, patch: Partial<PodcastSpeakerInput>) => {
    const oldName = speakers[idx].name;
    setSpeakers((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
    if (patch.name && patch.name !== oldName) {
      setLines((prev) =>
        prev.map((l) => (l.speaker === oldName ? { ...l, speaker: patch.name! } : l)),
      );
    }
  };

  const handleRemoveSpeaker = (idx: number) => {
    if (speakers.length <= 2) return;
    const removedName = speakers[idx].name;
    const remaining = speakers.filter((_, i) => i !== idx);
    setSpeakers(remaining);
    setLines((prev) =>
      prev.map((l) => (l.speaker === removedName ? { ...l, speaker: remaining[0].name } : l)),
    );
  };

  const handleVideoSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPodcastError(null);
    setProcessingVideo(true);
    try {
      const processed = await processMediaFiles(fileList, { maxImages: 3, frameCount: 3 });
      setPodcastFrames(processed.frames);
      pushToast(
        processed.sourceType === 'video' ? 'Frame video diekstrak' : 'Gambar ditambahkan',
        'Topik video siap dijadikan obrolan podcast.',
        'success',
      );
    } catch (err) {
      setPodcastError(err instanceof Error ? err.message : 'Gagal membaca file media.');
    } finally {
      setProcessingVideo(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleGeneratePodcastScript = async () => {
    if (podcastTopic.trim().length < 3 && podcastFrames.length === 0) {
      setPodcastError('Tulis topik obrolan atau unggah video referensi terlebih dahulu.');
      return;
    }

    setPodcastError(null);
    setGeneratingScript(true);
    try {
      const res = await requestPodcastScript({
        topic: podcastTopic.trim() || 'Bahas isi video yang dilampirkan dengan gaya ngobrol santai',
        speakers,
        turns: podcastTurns,
        vibe: podcastVibe,
        aiModel,
        images:
          podcastFrames.length > 0
            ? podcastFrames.map((f) => ({ mimeType: f.mimeType, data: f.data }))
            : undefined,
      });

      setPodcastTitle(res.title);
      setLines(res.lines);
      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Skrip podcast selesai', `${res.lines.length} dialog siap dirender.`, 'success');
    } catch (err) {
      setPodcastError(err instanceof Error ? err.message : 'Gagal menyusun dialog podcast.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleRenderPodcast = async () => {
    if (lines.length === 0) {
      setPodcastError('Tambahkan minimal 1 baris dialog.');
      return;
    }

    setPodcastError(null);
    setRenderingPodcast(true);
    try {
      const res = await requestPodcastRender({
        speakers,
        lines,
        pauseMs,
      });

      if (podcastAudioUrl) URL.revokeObjectURL(podcastAudioUrl);
      const nextUrl = base64ToAudioUrl(res.audioBase64, res.mimeType || 'audio/wav');
      setPodcastAudioUrl(nextUrl);
      setPodcastAudioMeta({
        speakersCount: res.speakersCount || speakers.length,
        model: res.model,
      });

      await logActivity({
        action: 'Render Podcast Multi-Karakter',
        module: 'Voice & Podcast',
        summary: `"${podcastTitle}" (${speakers.length} karakter, ${lines.length} dialog)`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });
      await syncCounters({
        totalAudios: computedStats.totalAudios + 1,
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });
      pushToast('Podcast berhasil dirender', 'Semua karakter sudah tergabung dalam 1 audio WAV.', 'success');
    } catch (err) {
      setPodcastError(err instanceof Error ? err.message : 'Gagal merender audio podcast.');
    } finally {
      setRenderingPodcast(false);
    }
  };

  const handleDownloadSrt = () => {
    if (lines.length === 0) return;
    const srt = formatSrtFromLines(lines);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${podcastTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'podcast'}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Subtitle SRT diunduh', undefined, 'success');
  };

  const handleSavePodcastScript = async () => {
    if (lines.length === 0) return;
    const scriptText = lines.map((l) => `${l.speaker}: ${l.text}`).join('\n');
    await createItem({
      title: `Podcast · ${podcastTitle}`.slice(0, 120),
      content: scriptText,
      category: 'audio',
      folder: 'Podcast',
      tags: ['podcast', `${speakers.length}-karakter`],
      isFavorite: false,
      sourceModule: 'Voice & Podcast',
      modelUsed: podcastAudioMeta?.model || 'gemini-3.8-flash-tts',
      notes: `Karakter: ${speakers.map((s) => `${s.name} (${s.voice})`).join(', ')}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Voice & Podcast Studio
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Ubah teks jadi voice over Bahasa Indonesia super natural, atau render obrolan beberapa karakter seperti podcast asli.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0E0F19] border border-white/[0.06] shrink-0">
          <button
            type="button"
            onClick={() => setTab('single')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'single'
                ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Voice Over
          </button>
          <button
            type="button"
            onClick={() => setTab('podcast')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'podcast'
                ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Podcast Multi-Karakter
          </button>
        </div>
      </div>

      {/* ---------- TAB 1: SINGLE VOICE OVER ---------- */}
      {tab === 'single' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleRenderSingle(e)}
            className="xl:col-span-7 studio-surface rounded-2xl p-6 space-y-5"
          >
            <div>
              <label htmlFor="tts-text" className="block text-xs text-[#85869D] mb-1.5">
                Naskah Voice Over (Bahasa Indonesia natural)
              </label>
              <textarea
                id="tts-text"
                rows={7}
                maxLength={4000}
                value={singleText}
                onChange={(e) => setSingleText(e.target.value)}
                placeholder="Tulis seperti ngobrol dengan rekan sendiri. Contoh: Eh, pernah nggak sih lu ngerasa ide di kepala udah keren banget, tapi pas dieksekusi malah datar? <breath> Nah, coba deh dengerin cara simpel ini..."
                className="w-full p-4 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] leading-relaxed focus:border-[#9370FF] focus:outline-none resize-y"
              />
              <p className="text-[11px] text-[#62647A] mt-1.5 tabular-nums">
                {singleText.length}/4000 karakter · Tips: pakai &lt;breath&gt; atau &lt;laugh&gt; secukupnya biar makin manusiawi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tts-emotion" className="block text-xs text-[#85869D] mb-1.5">
                  Gaya & Emosi Bicara
                </label>
                <select
                  id="tts-emotion"
                  value={singleEmotion}
                  onChange={(e) => setSingleEmotion(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
                >
                  {VOICE_EMOTIONS.map((em) => (
                    <option key={em.id} value={em.id} className="bg-[#121421]">
                      {em.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tts-model" className="block text-xs text-[#85869D] mb-1.5">
                  Mesin Suara Gratis
                </label>
                <select
                  id="tts-model"
                  value={ttsModel}
                  onChange={(e) => setTtsModel(e.target.value as typeof ttsModel)}
                  className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
                >
                  <option value="gemini-3.8-flash-tts" className="bg-[#121421]">
                    Gemini 3.8 Flash TTS (Paling Natural)
                  </option>
                  <option value="gemini-3.8-flash-lite-tts" className="bg-[#121421]">
                    Gemini 3.8 Flash Lite TTS (Cepat)
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tts-custom-style" className="block text-xs text-[#85869D] mb-1.5">
                Arahan Tambahan (Opsional)
              </label>
              <input
                id="tts-custom-style"
                type="text"
                maxLength={140}
                value={singleCustomStyle}
                onChange={(e) => setSingleCustomStyle(e.target.value)}
                placeholder="Misal: Tempo agak santai, intonasi hangat seperti ngobrol di kafe..."
                className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
              />
            </div>

            {singleError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{singleError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={singleLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {singleLoading ? 'Merender suara natural...' : 'Render Voice Over (WAV)'}
            </button>
          </form>

          {/* Character Picker + Player */}
          <div className="xl:col-span-5 space-y-5">
            <section className="studio-surface rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#F2F1FA]">
                Pilih Karakter Suara
              </h2>
              <div className="space-y-2">
                {VOICE_PRESETS.map((v) => {
                  const selected = singleVoice === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSingleVoice(v.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#9370FF]/14 border-[#9370FF]/40'
                          : 'bg-[#090A12] border-white/[0.06] hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#F2F1FA]">{v.name}</span>
                        <span className="text-[11px] text-[#85869D]">{v.gender}</span>
                      </div>
                      <p className="text-xs text-[#85869D] mt-0.5">{v.vibe}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {singleAudioUrl && (
              <section className="studio-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#85869D]">
                  <span className="text-[#D77CFF] font-medium">Audio Siap</span>
                  <span className="font-mono">{singleAudioMeta?.voice}</span>
                </div>
                <audio controls src={singleAudioUrl} className="w-full" />
                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={singleAudioUrl}
                    download={`voice-over-${singleAudioMeta?.voice || 'studio'}.wav`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-xs font-medium transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh WAV
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleSaveSingleScript()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Simpan
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* ---------- TAB 2: MULTI-CHARACTER PODCAST ---------- */}
      {tab === 'podcast' && (
        <div className="space-y-6">
          {/* Setup: Characters + Topic / Video Upload */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <section className="xl:col-span-5 studio-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#F2F1FA]">
                  Karakter Podcast ({speakers.length}/4)
                </h2>
                {speakers.length < 4 && (
                  <button
                    type="button"
                    onClick={handleAddSpeaker}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Karakter
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {speakers.map((sp, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#090A12] border border-white/[0.06] space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sp.name}
                        maxLength={32}
                        onChange={(e) => handleUpdateSpeaker(idx, { name: e.target.value })}
                        placeholder="Nama karakter"
                        className="flex-1 h-9 px-2.5 rounded-lg bg-[#121421] border border-white/10 text-xs font-medium text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
                      />
                      <select
                        value={sp.voice}
                        onChange={(e) => handleUpdateSpeaker(idx, { voice: e.target.value as VoiceId })}
                        aria-label={`Suara ${sp.name}`}
                        className="h-9 px-2 rounded-lg bg-[#121421] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
                      >
                        {VOICE_PRESETS.map((v) => (
                          <option key={v.id} value={v.id} className="bg-[#121421]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                      {speakers.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSpeaker(idx)}
                          className="p-1.5 text-[#85869D] hover:text-rose-400 cursor-pointer"
                          aria-label="Hapus karakter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={sp.persona}
                      maxLength={180}
                      onChange={(e) => handleUpdateSpeaker(idx, { persona: e.target.value })}
                      placeholder="Kepribadian / gaya ngobrol karakter..."
                      className="w-full h-8 px-2.5 rounded-lg bg-[#121421] border border-white/[0.06] text-xs text-[#C8C7DA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#62647A] leading-relaxed">
                2 karakter menggunakan mode percakapan native Gemini 3.8 Flash TTS; 3–4 karakter digabung otomatis menjadi satu file WAV mulus.
              </p>
            </section>

            <section className="xl:col-span-7 studio-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-sm font-semibold text-[#F2F1FA]">
                  Buat Skrip Obrolan Otomatis
                </h2>
                <ModelSelector value={aiModel} onChange={setAiModel} id="pod-model" />
              </div>

              <div>
                <label htmlFor="pod-topic" className="block text-xs text-[#85869D] mb-1.5">
                  Topik Pembahasan
                </label>
                <textarea
                  id="pod-topic"
                  rows={2}
                  maxLength={1200}
                  value={podcastTopic}
                  onChange={(e) => setPodcastTopic(e.target.value)}
                  placeholder="Contoh: Kenapa banyak konten bagus tetap sepi penonton di 3 detik pertama, bahas kayak ngobrol santai bareng rekan..."
                  className="w-full p-3 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="pod-vibe" className="block text-xs text-[#85869D] mb-1">
                    Suasana Obrolan
                  </label>
                  <input
                    id="pod-vibe"
                    type="text"
                    value={podcastVibe}
                    onChange={(e) => setPodcastVibe(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pod-turns" className="block text-xs text-[#85869D] mb-1">
                    Jumlah Dialog
                  </label>
                  <input
                    id="pod-turns"
                    type="number"
                    min={4}
                    max={16}
                    value={podcastTurns}
                    onChange={(e) => setPodcastTurns(Math.max(4, Math.min(16, Number(e.target.value) || 8)))}
                    className="w-full h-9 px-3 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] tabular-nums focus:border-[#9370FF] focus:outline-none"
                  />
                </div>
              </div>

              {/* Optional Video/Image Upload */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#090A12] hover:bg-[#171A2B] border border-dashed border-white/20 text-xs text-[#C8C7DA] cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-[#9370FF]" />
                  {processingVideo ? 'Memproses media...' : 'Upload Video/Gambar (Opsional)'}
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => void handleVideoSelected(e.target.files)}
                />
                {podcastFrames.length > 0 && (
                  <div className="flex items-center gap-2">
                    {podcastFrames.map((f, i) => (
                      <img key={i} src={f.previewUrl} alt={f.label} className="w-12 h-8 object-cover rounded border border-white/15" />
                    ))}
                    <button
                      type="button"
                      onClick={() => setPodcastFrames([])}
                      className="text-xs text-rose-400 hover:underline cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <X className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleGeneratePodcastScript()}
                disabled={generatingScript || processingVideo}
                className="w-full py-2.5 rounded-xl bg-[#171A2B] hover:bg-[#1E2238] border border-[#9370FF]/35 text-sm font-medium text-[#F2F1FA] transition-colors cursor-pointer disabled:opacity-50"
              >
                {generatingScript ? 'Menulis skrip podcast...' : 'Buat Dialog Podcast Otomatis'}
              </button>
            </section>
          </div>

          {/* Dialogue Editor + Render All */}
          <section className="studio-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <input
                type="text"
                value={podcastTitle}
                onChange={(e) => setPodcastTitle(e.target.value)}
                aria-label="Judul episode podcast"
                className="flex-1 min-w-[200px] bg-transparent font-display text-lg font-semibold text-[#F2F1FA] focus:outline-none"
              />
              <div className="flex items-center gap-3 text-xs text-[#85869D]">
                <label htmlFor="pod-pause" className="whitespace-nowrap">
                  Jeda (ms):
                </label>
                <input
                  id="pod-pause"
                  type="number"
                  min={0}
                  max={1200}
                  step={40}
                  value={pauseMs}
                  onChange={(e) => setPauseMs(Math.max(0, Math.min(1200, Number(e.target.value) || 0)))}
                  className="w-20 h-8 px-2 rounded-lg bg-[#090A12] border border-white/10 text-xs text-[#F2F1FA] tabular-nums focus:border-[#9370FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      {
                        speaker: speakers[prev.length % speakers.length].name,
                        text: '',
                        style: 'Natural Indonesian conversational tone',
                      },
                    ])
                  }
                  disabled={lines.length >= 16}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#171A2B] border border-white/10 text-[#F2F1FA] cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Baris
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {lines.map((line, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-[#090A12] border border-white/[0.06] flex flex-col sm:flex-row gap-3 items-start"
                >
                  <select
                    value={line.speaker}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((item, idx) =>
                          idx === i ? { ...item, speaker: e.target.value } : item,
                        ),
                      )
                    }
                    className="sm:w-36 h-9 px-2.5 rounded-lg bg-[#121421] border border-white/10 text-xs font-medium text-[#D77CFF] focus:border-[#9370FF] focus:outline-none shrink-0"
                  >
                    {speakers.map((s) => (
                      <option key={s.name} value={s.name} className="bg-[#121421]">
                        {s.name} ({s.voice})
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={line.text}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((item, idx) =>
                          idx === i ? { ...item, text: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Tulis dialog karakter di sini..."
                    className="flex-1 w-full p-2.5 rounded-lg bg-[#121421] border border-white/[0.06] text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none resize-y"
                  />
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                    className="p-2 text-[#85869D] hover:text-rose-400 cursor-pointer shrink-0"
                    aria-label="Hapus dialog"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {podcastError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{podcastError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={handleDownloadSrt}
                disabled={lines.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer disabled:opacity-50"
              >
                <Subtitles className="w-3.5 h-3.5" />
                Unduh Subtitle SRT
              </button>
              <button
                type="button"
                onClick={() => void handleRenderPodcast()}
                disabled={renderingPodcast || lines.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                {renderingPodcast ? 'Merender semua karakter...' : 'Render Podcast (Semua Karakter)'}
              </button>
            </div>
          </section>

          {podcastAudioUrl && (
            <section className="studio-surface rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#85869D]">
                <span className="text-[#D77CFF] font-medium">
                  Audio Podcast Gabungan Siap Diputar
                </span>
                <span className="font-mono tabular-nums">
                  {podcastAudioMeta?.speakersCount} karakter · {podcastAudioMeta?.model}
                </span>
              </div>
              <audio controls src={podcastAudioUrl} className="w-full" />
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={podcastAudioUrl}
                  download={`${podcastTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'podcast'}.wav`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Podcast WAV
                </a>
                <button
                  type="button"
                  onClick={() => void handleSavePodcastScript()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Simpan Skrip ke Tersimpan
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
