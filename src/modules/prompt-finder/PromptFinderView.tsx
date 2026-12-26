import { useRef, useState } from 'react';
import {
  UploadCloud,
  X,
  Copy,
  Check,
  BookmarkPlus,
  Download,
  AlertCircle,
  Film,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { requestReferencePrompt, type ReferencePromptResponse } from '../../lib/api';
import { ModelSelector } from '../../components/ModelSelector';
import {
  VISUAL_STYLES,
  TARGET_GENERATORS,
  type FreeModelId,
} from '../../types/studio';

interface EncodedFrame {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // raw base64 without prefix
  previewUrl: string;
  label: string;
}

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
const MAX_DIMENSION = 1024;

function compressImageToJpeg(file: File): Promise<EncodedFrame> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas tidak tersedia.');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const base64 = dataUrl.split(',')[1] || '';
        URL.revokeObjectURL(objectUrl);
        resolve({
          mimeType: 'image/jpeg',
          data: base64,
          previewUrl: dataUrl,
          label: file.name,
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca gambar. Pastikan format JPG, PNG, atau WEBP.'));
    };
    img.src = objectUrl;
  });
}

function extractVideoFrames(file: File, frameCount = 3): Promise<EncodedFrame[]> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Video gagal diproses. Coba format MP4 atau WEBM standar.'));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
        const points =
          frameCount === 1
            ? [duration * 0.5]
            : [duration * 0.15, duration * 0.5, duration * 0.85].slice(0, frameCount);

        const canvas = document.createElement('canvas');
        const scale = Math.min(1, MAX_DIMENSION / Math.max(video.videoWidth || 640, video.videoHeight || 360));
        canvas.width = Math.max(1, Math.round((video.videoWidth || 640) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas tidak tersedia.');

        const frames: EncodedFrame[] = [];
        for (let i = 0; i < points.length; i += 1) {
          const targetTime = Math.min(duration - 0.05, Math.max(0, points[i]));
          await new Promise<void>((res, rej) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              video.removeEventListener('error', onErr);
              res();
            };
            const onErr = () => {
              video.removeEventListener('seeked', onSeeked);
              video.removeEventListener('error', onErr);
              rej(new Error('Gagal mengambil frame video.'));
            };
            video.addEventListener('seeked', onSeeked);
            video.addEventListener('error', onErr);
            video.currentTime = targetTime;
          });

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          const base64 = dataUrl.split(',')[1] || '';
          frames.push({
            mimeType: 'image/jpeg',
            data: base64,
            previewUrl: dataUrl,
            label: `Frame ${i + 1} (${targetTime.toFixed(1)} dtk)`,
          });
        }
        cleanup();
        resolve(frames);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = objectUrl;
  });
}

export function PromptFinderView() {
  const { profile, syncCounters } = useAuth();
  const { computedStats, createItem, logActivity, pushToast } = useStudio();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [aiModel, setAiModel] = useState<FreeModelId>('gemini-3.5-flash-lite');
  const [sourceType, setSourceType] = useState<'image' | 'video'>('image');
  const [frames, setFrames] = useState<EncodedFrame[]>([]);
  const [style, setStyle] = useState<string>(profile?.preferredStyle || 'Realistic Cinematic');
  const [detailLevel, setDetailLevel] = useState<'ringkas' | 'standar' | 'sangat_detail'>('standar');
  const [targetGenerator, setTargetGenerator] = useState<string>(TARGET_GENERATORS[0]);
  const [extraNote, setExtraNote] = useState('');
  const [processingFile, setProcessingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReferencePromptResponse | null>(null);
  const [editableImagePrompt, setEditableImagePrompt] = useState('');
  const [editableVideoPrompt, setEditableVideoPrompt] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setProcessingFile(true);

    try {
      const file = fileList[0];
      if (file.type.startsWith('video/')) {
        if (file.size > MAX_VIDEO_BYTES) {
          throw new Error('Ukuran video maksimal 40 MB.');
        }
        const extracted = await extractVideoFrames(file, 3);
        setSourceType('video');
        setFrames(extracted);
        pushToast('Frame video diekstrak', `${extracted.length} frame siap dianalisis.`, 'success');
      } else if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error('Ukuran gambar maksimal 6 MB per file.');
        }
        const incoming = Array.from(fileList)
          .filter((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
          .slice(0, 4);
        const encoded = await Promise.all(incoming.map((f) => compressImageToJpeg(f)));
        setSourceType('image');
        setFrames(encoded);
      } else {
        throw new Error('Format belum didukung. Gunakan JPG, PNG, WEBP, MP4, atau MOV/WEBM.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file.');
    } finally {
      setProcessingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = async () => {
    if (frames.length === 0) {
      setError('Unggah gambar atau video referensi terlebih dahulu.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await requestReferencePrompt({
        images: frames.map((f) => ({ mimeType: f.mimeType, data: f.data })),
        sourceType,
        style,
        detailLevel,
        targetGenerator,
        extraNote,
        aiModel,
      });

      setResult(res);
      setEditableImagePrompt(res.imagePrompt);
      setEditableVideoPrompt(res.videoPrompt);

      await logActivity({
        action: 'Analisis Referensi Prompt',
        module: 'Prompt Finder',
        summary: `Menganalisis ${sourceType === 'video' ? `${frames.length} frame video` : `${frames.length} gambar`} (${style})`,
        tokensUsed: res.estimatedTokens,
        status: 'success',
      });

      await syncCounters({
        totalTokensUsed: computedStats.totalTokensUsed + res.estimatedTokens,
      });

      pushToast('Prompt berhasil dihasilkan', `Model: ${res.model}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menganalisis referensi.');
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

  const buildFullText = () => {
    if (!result) return '';
    return [
      `RINGKASAN VISUAL:\n${result.visualSummary}`,
      `\nGAYA TERDETEKSI: ${result.detectedStyle}`,
      `\nIMAGE PROMPT:\n${editableImagePrompt}`,
      `\nVIDEO PROMPT:\n${editableVideoPrompt}`,
      `\nNEGATIVE PROMPT:\n${result.negativePrompt}`,
      `\nARAHAN KAMERA:\n${result.cameraNotes}`,
      `\nBREAKDOWN SCENE:\n${result.scenePrompts.map((s) => `- ${s.scene}: ${s.description}`).join('\n')}`,
    ].join('\n');
  };

  const handleSave = async (isFavorite = false) => {
    if (!result) return;
    await createItem({
      title: `Prompt Referensi · ${result.detectedStyle || style}`.slice(0, 120),
      content: buildFullText(),
      category: 'prompt',
      folder: 'Prompt Finder',
      tags: [sourceType, style, targetGenerator],
      isFavorite,
      sourceModule: 'Prompt Finder',
      modelUsed: result.model,
      notes: extraNote || result.cameraNotes,
    });
  };

  const handleDownload = () => {
    const text = buildFullText();
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prompt-referensi-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Prompt Finder
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Unggah gambar atau video referensi, lalu ubah menjadi prompt gambar, video, dan scene siap pakai.
          </p>
        </div>
        <ModelSelector value={aiModel} onChange={setAiModel} id="pf-model" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Upload & Options */}
        <section className="xl:col-span-5 studio-surface rounded-2xl p-6 space-y-5">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className="border border-dashed border-white/20 hover:border-[#9370FF]/60 bg-[#090A12] rounded-xl p-7 text-center cursor-pointer transition-colors"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
          >
            <UploadCloud className="w-8 h-8 text-[#9370FF] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#F2F1FA]">
              {processingFile ? 'Memproses file...' : 'Pilih atau tarik gambar / video ke sini'}
            </p>
            <p className="text-xs text-[#62647A] mt-1">
              JPG, PNG, WEBP (maks 4 gambar) atau MP4/MOV/WEBM (ekstrak 3 frame otomatis)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
              multiple
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
          </div>

          {frames.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#85869D]">
                <span className="inline-flex items-center gap-1.5">
                  {sourceType === 'video' ? <Film className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  {frames.length} {sourceType === 'video' ? 'frame video siap' : 'gambar siap'}
                </span>
                <button
                  type="button"
                  onClick={() => setFrames([])}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {frames.map((frame, idx) => (
                  <div key={`${frame.label}-${idx}`} className="relative rounded-lg overflow-hidden border border-white/10 aspect-video bg-[#090A12]">
                    <img src={frame.previewUrl} alt={frame.label} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setFrames((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white hover:bg-black cursor-pointer"
                      aria-label="Hapus frame"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-style" className="block text-xs text-[#85869D] mb-1.5">
                Gaya Visual
              </label>
              <select
                id="pf-style"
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
              <label htmlFor="pf-target" className="block text-xs text-[#85869D] mb-1.5">
                Model Target
              </label>
              <select
                id="pf-target"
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
            <span className="block text-xs text-[#85869D] mb-1.5">Tingkat Detail Prompt</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#090A12] border border-white/[0.06]">
              {[
                { id: 'ringkas', label: 'Ringkas' },
                { id: 'standar', label: 'Standar' },
                { id: 'sangat_detail', label: 'Sangat Detail' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDetailLevel(opt.id as typeof detailLevel)}
                  className={`py-2 px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    detailLevel === opt.id
                      ? 'bg-[#9370FF]/20 text-[#F2F1FA] border border-[#9370FF]/35'
                      : 'text-[#85869D] hover:text-[#F2F1FA] border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="pf-note" className="block text-xs text-[#85869D] mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="pf-note"
              type="text"
              maxLength={600}
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              placeholder="Misal: ubah suasana jadi hujan malam, rasio 9:16..."
              className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={loading || processingFile || frames.length === 0}
            className="w-full py-3 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Menganalisis referensi...' : 'Hasilkan Prompt dari Referensi'}
          </button>
        </section>

        {/* Results */}
        <section className="xl:col-span-7 studio-surface rounded-2xl p-6 min-h-[420px]">
          {!result && !loading ? (
            <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-6">
              <ImageIcon className="w-9 h-9 text-[#62647A] mb-3" />
              <p className="font-display text-base font-semibold text-[#F2F1FA]">
                Hasil analisis akan tampil di sini
              </p>
              <p className="text-xs text-[#85869D] mt-1.5 max-w-sm leading-relaxed">
                Unggah gambar atau potongan video di sebelah kiri untuk mendapatkan prompt gambar,
                video, negative prompt, dan arahan kamera.
              </p>
            </div>
          ) : loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-5 w-44 bg-white/[0.06] rounded" />
              <div className="h-20 bg-white/[0.04] rounded-xl" />
              <div className="h-28 bg-white/[0.04] rounded-xl" />
              <div className="h-28 bg-white/[0.04] rounded-xl" />
            </div>
          ) : result ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div className="text-xs text-[#85869D]">
                  <span className="text-[#D77CFF] font-medium">{result.detectedStyle}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono">{result.model}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="tabular-nums font-mono">{result.estimatedTokens} token</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9370FF]/18 hover:bg-[#9370FF]/28 border border-[#9370FF]/35 text-xs font-medium text-[#F2F1FA] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Simpan
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-xs font-medium text-[#85869D] mb-1.5">Analisis Visual</h2>
                <p className="text-sm text-[#E5E4F0] leading-relaxed">{result.visualSummary}</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="res-img-prompt" className="text-xs font-medium text-[#85869D]">
                    Image Generation Prompt (bisa diedit)
                  </label>
                  <button
                    type="button"
                    onClick={() => void copyText('img', editableImagePrompt)}
                    className="inline-flex items-center gap-1 text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'img' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'img' ? 'Disalin' : 'Salin'}
                  </button>
                </div>
                <textarea
                  id="res-img-prompt"
                  rows={4}
                  value={editableImagePrompt}
                  onChange={(e) => setEditableImagePrompt(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[#090A12] border border-white/[0.08] text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none resize-y"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="res-vid-prompt" className="text-xs font-medium text-[#85869D]">
                    Video Generation Prompt (bisa diedit)
                  </label>
                  <button
                    type="button"
                    onClick={() => void copyText('vid', editableVideoPrompt)}
                    className="inline-flex items-center gap-1 text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                  >
                    {copiedKey === 'vid' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'vid' ? 'Disalin' : 'Salin'}
                  </button>
                </div>
                <textarea
                  id="res-vid-prompt"
                  rows={3}
                  value={editableVideoPrompt}
                  onChange={(e) => setEditableVideoPrompt(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[#090A12] border border-white/[0.08] text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#85869D]">Negative Prompt</span>
                    <button
                      type="button"
                      onClick={() => void copyText('neg', result.negativePrompt)}
                      className="text-xs text-[#9370FF] hover:text-[#D77CFF] cursor-pointer"
                    >
                      {copiedKey === 'neg' ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                  <p className="p-3 rounded-xl bg-[#090A12] border border-white/[0.06] text-xs text-[#C8C7DA] leading-relaxed">
                    {result.negativePrompt}
                  </p>
                </div>
                <div>
                  <span className="block text-xs font-medium text-[#85869D] mb-1.5">
                    Arahan Kamera & Gerak
                  </span>
                  <p className="p-3 rounded-xl bg-[#090A12] border border-white/[0.06] text-xs text-[#C8C7DA] leading-relaxed">
                    {result.cameraNotes}
                  </p>
                </div>
              </div>

              {result.scenePrompts.length > 0 && (
                <div className="pt-3 border-t border-white/[0.06]">
                  <h3 className="text-xs font-medium text-[#85869D] mb-3">Prompt per Scene</h3>
                  <div className="divide-y divide-white/[0.06]">
                    {result.scenePrompts.map((s, idx) => (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F2F1FA]">{s.scene}</p>
                          <p className="text-xs text-[#C8C7DA] mt-0.5 leading-relaxed">{s.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(`scene-${idx}`, s.description)}
                          className="text-[#85869D] hover:text-[#F2F1FA] p-1 shrink-0 cursor-pointer"
                          aria-label="Salin scene"
                        >
                          {copiedKey === `scene-${idx}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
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
