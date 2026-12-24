export interface EncodedFrame {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // raw base64 without data URL prefix
  previewUrl: string;
  label: string;
}

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
const MAX_DIMENSION = 1024;

export function compressImageToJpeg(file: File): Promise<EncodedFrame> {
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
      reject(new Error('Gagal membaca gambar. Gunakan JPG, PNG, atau WEBP.'));
    };
    img.src = objectUrl;
  });
}

export function extractVideoFrames(file: File, frameCount = 3): Promise<EncodedFrame[]> {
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
        const scale = Math.min(
          1,
          MAX_DIMENSION / Math.max(video.videoWidth || 640, video.videoHeight || 360),
        );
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

export async function processMediaFiles(
  fileList: FileList | null,
  options: { maxImages?: number; frameCount?: number; allowVideo?: boolean } = {},
): Promise<{ sourceType: 'image' | 'video'; frames: EncodedFrame[] }> {
  const { maxImages = 4, frameCount = 3, allowVideo = true } = options;
  if (!fileList || fileList.length === 0) {
    throw new Error('Tidak ada file yang dipilih.');
  }
  const first = fileList[0];
  if (first.type.startsWith('video/')) {
    if (!allowVideo) {
      throw new Error('Silakan unggah gambar JPG, PNG, atau WEBP.');
    }
    if (first.size > MAX_VIDEO_BYTES) {
      throw new Error('Ukuran video maksimal 40 MB.');
    }
    const frames = await extractVideoFrames(first, frameCount);
    return { sourceType: 'video', frames };
  }

  const validImages = Array.from(fileList)
    .filter((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
    .slice(0, maxImages);

  if (validImages.length === 0) {
    throw new Error('Format belum didukung. Gunakan JPG, PNG, WEBP, atau MP4/MOV/WEBM.');
  }
  for (const img of validImages) {
    if (img.size > MAX_IMAGE_BYTES) {
      throw new Error('Ukuran gambar maksimal 6 MB per file.');
    }
  }
  const frames = await Promise.all(validImages.map((f) => compressImageToJpeg(f)));
  return { sourceType: 'image', frames };
}

export function base64ToAudioUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function formatSrtFromLines(
  lines: Array<{ speaker: string; text: string }>,
  avgWordsPerSecond = 2.3,
): string {
  let cursorSec = 0;
  const toStamp = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.round((sec - Math.floor(sec)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };

  return lines
    .map((line, i) => {
      const words = line.text.trim().split(/\s+/).filter(Boolean).length;
      const dur = Math.max(1.8, words / avgWordsPerSecond);
      const start = cursorSec;
      const end = start + dur;
      cursorSec = end + 0.3;
      return `${i + 1}\n${toStamp(start)} --> ${toStamp(end)}\n${line.speaker}: ${line.text.trim()}\n`;
    })
    .join('\n');
}
