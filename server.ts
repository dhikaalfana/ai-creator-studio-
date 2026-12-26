import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client (API key stays strictly on the server)
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Dedicated module-scope audioAi client (v1beta required for Gemini 3.8 TTS models)
const audioAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Strictly free-tier Gemini models (fastest first for instant response)
const FREE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
] as const;

const TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
] as const;

const VOICE_IDS = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'] as const;

type FreeModelId = (typeof FREE_MODELS)[number];
const DEFAULT_MODEL: FreeModelId = 'gemini-3.5-flash-lite';

const freeModelSchema = z.enum(FREE_MODELS).default(DEFAULT_MODEL);
const voiceSchema = z.enum(VOICE_IDS).default('Puck');

// Helper: wrap raw L16 PCM (24kHz, mono, 16-bit LE) in a standard 44-byte WAV header
function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

// Per-user rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 35;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthRequest extends Request {
  authUser?: VerifiedUser;
}

async function requireFirebaseAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Akses ditolak. Silakan login terlebih dahulu.',
      code: 'AUTH_MISSING',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({
      error: 'Token sesi tidak valid.',
      code: 'AUTH_INVALID',
    });
    return;
  }

  try {
    const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const verifyRes = await fetch(lookupUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });

    if (!verifyRes.ok) {
      res.status(401).json({
        error: 'Sesi login telah berakhir. Silakan login ulang.',
        code: 'AUTH_EXPIRED',
      });
      return;
    }

    const payload = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId) {
      res.status(401).json({
        error: 'Akun tidak ditemukan atau token tidak valid.',
        code: 'AUTH_INVALID',
      });
      return;
    }

    req.authUser = {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(502).json({
      error: 'Gagal memverifikasi sesi autentikasi. Coba lagi sebentar.',
      code: 'AUTH_NETWORK_ERROR',
    });
  }
}

function handleGeminiError(error: unknown, res: Response) {
  const errObj = error as { status?: number; message?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;
  const rawMessage = errObj?.message || 'Unknown error';
  console.error(`Gemini API error (${status}):`, rawMessage.slice(0, 300));

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'Batas kuota model AI sedang tercapai. Coba ganti ke model AI gratis lainnya atau tunggu sebentar.',
      code: 'QUOTA_LIMIT_REACHED',
    });
    return;
  }
  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    res.status(403).json({
      error: 'Akses API AI ditolak. Periksa konfigurasi API key di panel Settings > Secrets.',
      code: 'AUTH_FAILED',
    });
    return;
  }
  if (status === 503 || rawMessage.includes('high demand') || rawMessage.includes('UNAVAILABLE')) {
    res.status(503).json({
      error: 'Model AI sedang ramai digunakan. Silakan coba lagi sebentar atau pilih Gemini Helium / Flash Lite.',
      code: 'MODEL_BUSY',
    });
    return;
  }
  if (status === 404) {
    res.status(502).json({
      error: 'Model AI tersebut sedang tidak tersedia. Silakan coba model Gemini lain.',
      code: 'MODEL_NOT_FOUND',
    });
    return;
  }

  res.status(502).json({
    error: 'Terjadi gangguan saat menghubungi layanan AI. Silakan coba lagi.',
    code: 'AI_UPSTREAM_ERROR',
  });
}

function isTransientOrQuotaError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;
  const msg = (errObj?.message || '').toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    msg.includes('resource_exhausted') ||
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('quota')
  );
}

async function createInteractionWithFallback(
  params: Omit<Parameters<NonNullable<typeof ai>['interactions']['create']>[0], 'model' | 'stream'>,
  preferredModel: FreeModelId,
) {
  if (!ai) throw new Error('AI_NOT_CONFIGURED');
  const candidates: FreeModelId[] = [
    preferredModel,
    ...FREE_MODELS.filter((m) => m !== preferredModel),
  ];

  let lastError: unknown;
  for (const model of candidates) {
    try {
      const interaction = await ai.interactions.create({
        ...params,
        model,
        stream: false,
      } as Parameters<NonNullable<typeof ai>['interactions']['create']>[0] & { stream: false });
      return { interaction, usedModel: model };
    } catch (error) {
      lastError = error;
      if (!isTransientOrQuotaError(error)) {
        throw error;
      }
      console.warn(`Fallback from ${model} due to transient/quota error.`);
    }
  }
  throw lastError;
}

function guardAiRequest(req: AuthRequest, res: Response): boolean {
  const uid = req.authUser?.uid || req.ip || 'anon';
  if (!checkRateLimit(uid)) {
    res.status(429).json({
      error: 'Batas permintaan tercapai. Tunggu satu menit lalu coba lagi.',
      code: 'RATE_LIMITED',
    });
    return false;
  }
  if (!ai || !audioAi) {
    res.status(503).json({
      error: 'Layanan AI server belum dikonfigurasi. Periksa panel Settings > Secrets.',
      code: 'AI_NOT_CONFIGURED',
    });
    return false;
  }
  return true;
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText || '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (!cleaned) {
    throw new Error('EMPTY_MODEL_JSON');
  }
  return JSON.parse(cleaned) as T;
}

function estimateTokens(inputChars: number, outputChars: number): number {
  return Math.max(1, Math.ceil((inputChars + outputChars) / 4));
}

// ---------- Zod Schemas ----------

const referenceImageSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().min(16).max(3_200_000),
});

const referencePromptSchema = z.object({
  images: z.array(referenceImageSchema).min(1, 'Unggah minimal 1 gambar atau frame video.').max(4),
  sourceType: z.enum(['image', 'video']).default('image'),
  style: z.string().trim().max(80).default('Realistic Cinematic'),
  detailLevel: z.enum(['ringkas', 'standar', 'sangat_detail']).default('standar'),
  targetGenerator: z.string().trim().max(60).default('Umum (Image & Video)'),
  extraNote: z.string().trim().max(600).default(''),
  aiModel: freeModelSchema,
});

const enhancePromptSchema = z.object({
  prompt: z.string().trim().min(4, 'Masukkan prompt minimal 4 karakter.').max(4000),
  style: z.string().trim().max(80).default('Realistic Cinematic'),
  targetGenerator: z.string().trim().max(60).default('Umum (Image & Video)'),
  focuses: z.array(z.string().trim().max(50)).max(8).default(['Detail Visual', 'Pencahayaan', 'Kamera']),
  aiModel: freeModelSchema,
});

const generateNarrationSchema = z.object({
  idea: z.string().trim().min(4, 'Tuliskan ide narasi minimal 4 karakter.').max(2000),
  genre: z.string().trim().max(60).default('Storytelling'),
  duration: z.string().trim().max(40).default('60 detik'),
  wordCount: z.number().int().min(40).max(2000).default(160),
  tone: z.string().trim().max(60).default('Santai & Natural'),
  emotion: z.string().trim().max(60).default('Penasaran'),
  audience: z.string().trim().max(100).default('Umum / Gen Z & Milenial'),
  platform: z.string().trim().max(60).default('YouTube Shorts'),
  structures: z.array(z.string().trim().max(50)).max(10).default([
    'Strong Hook',
    'Conflict',
    'Development',
    'Twist atau Solusi',
    'CTA',
  ]),
  existingScript: z.string().trim().max(15000).optional(),
  revisionInstruction: z.string().trim().max(600).optional(),
  aiModel: freeModelSchema,
});

const analyzeNarrationSchema = z.object({
  script: z.string().trim().min(15, 'Naskah terlalu pendek untuk dianalisis (min 15 karakter).').max(15000),
  genre: z.string().trim().max(60).default('Storytelling'),
  platform: z.string().trim().max(60).default('YouTube Shorts'),
  aiModel: freeModelSchema,
});

const roastSchema = z.object({
  content: z.string().trim().min(5, 'Masukkan karya minimal 5 karakter untuk di-roast.').max(10000),
  targetType: z.enum([
    'narasi',
    'hook',
    'storytelling',
    'video',
    'thumbnail',
    'judul',
    'pacing',
    'visual',
    'cta',
    'retention',
  ]).default('narasi'),
  mode: z.enum(['brutal', 'professional']).default('brutal'),
  aiModel: freeModelSchema,
});

const singleTtsSchema = z.object({
  text: z.string().trim().min(2, 'Masukkan teks minimal 2 karakter.').max(4000),
  voice: voiceSchema,
  style: z.string().trim().max(260).default(
    'Very natural, warm conversational Indonesian, like chatting casually with a close friend',
  ),
  ttsModel: z.enum(TTS_MODELS).default('gemini-3.8-flash-tts'),
});

const podcastSpeakerSchema = z.object({
  name: z.string().trim().min(1).max(32),
  voice: voiceSchema,
  persona: z.string().trim().max(180).default('Santai, akrab, suka nyeletuk natural'),
});

const podcastLineSchema = z.object({
  speaker: z.string().trim().min(1).max(32),
  text: z.string().trim().min(1).max(800),
  style: z.string().trim().max(220).default('Natural conversational Indonesian podcast tone'),
});

const podcastScriptSchema = z.object({
  topic: z.string().trim().min(3, 'Tuliskan topik obrolan minimal 3 karakter.').max(1200),
  speakers: z.array(podcastSpeakerSchema).min(2, 'Minimal 2 karakter podcast.').max(4),
  turns: z.number().int().min(4).max(16).default(8),
  vibe: z.string().trim().max(160).default('Obrolan santai bareng teman dekat, hangat, ada tawa ringan'),
  aiModel: freeModelSchema,
  images: z.array(referenceImageSchema).max(3).optional(),
});

const podcastRenderSchema = z.object({
  speakers: z.array(podcastSpeakerSchema).min(2, 'Minimal 2 karakter.').max(4),
  lines: z.array(podcastLineSchema).min(1, 'Tambahkan minimal 1 dialog.').max(16),
  pauseMs: z.number().int().min(0).max(1200).default(240),
});

const keywordResearchSchema = z.object({
  topic: z.string().trim().max(800).default(''),
  platform: z.string().trim().max(60).default('YouTube Shorts'),
  aiModel: freeModelSchema,
  images: z.array(referenceImageSchema).max(3).optional(),
  sourceType: z.enum(['text', 'image', 'video']).default('text'),
});

// ---------- Express Setup ----------

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Higher body limit strictly on routes that can accept compressed image/video frames
app.use('/api/ai/reference-prompt', express.json({ limit: '12mb' }));
app.use('/api/ai/podcast-dialogue', express.json({ limit: '10mb' }));
app.use('/api/ai/keyword-research', express.json({ limit: '10mb' }));
app.use(express.json({ limit: '2mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Public health & free-model catalog
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'AI CREATOR STUDIO by MR.DAY',
    phase: 3,
    timestamp: new Date().toISOString(),
    aiConfigured: Boolean(ai && audioAi),
    defaultModel: DEFAULT_MODEL,
    availableModels: FREE_MODELS,
    ttsModels: TTS_MODELS,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// Phase 2.1: AI Reference Prompt Finder
app.post('/api/ai/reference-prompt', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = referencePromptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input referensi tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { images, sourceType, style, detailLevel, targetGenerator, extraNote, aiModel } = parsed.data;
  const detailHint =
    detailLevel === 'ringkas'
      ? 'Ringkas, padat, langsung ke poin utama.'
      : detailLevel === 'sangat_detail'
        ? 'Sangat detail, kaya tekstur, pencahayaan volumetrik, komposisi lensa, atmosfer, dan gerakan mikro.'
        : 'Detail seimbang dan jelas untuk hasil konsisten.';

  const promptText = [
    `Analisis ${sourceType === 'video' ? `${images.length} frame berurutan dari video` : 'gambar referensi'} ini secara profesional.`,
    `Identifikasi: objek, karakter, ekspresi, pencahayaan, palet warna, lingkungan, sudut kamera, komposisi, gaya visual, dan suasana.${sourceType === 'video' ? ' Analisis pula pergerakan kamera dan transisi/gerakan karakter antar frame.' : ''}`,
    `Gaya target: ${style}. Target generator: ${targetGenerator}. Tingkat detail: ${detailLevel} (${detailHint}).`,
    extraNote ? `Catatan kreator: ${extraNote}` : '',
    'visualSummary dan cameraNotes dalam Bahasa Indonesia. imagePrompt, videoPrompt, negativePrompt, dan scenePrompts boleh berbahasa Inggris sinematik agar kompatibel maksimal dengan generator gambar/video AI.',
  ].filter(Boolean).join('\n');

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah visual director & prompt engineer kelas atas di AI CREATOR STUDIO by MR.DAY. Selalu balas strictly dalam JSON sesuai skema.',
        input: [
          ...images.map((img) => ({ type: 'image' as const, mime_type: img.mimeType, data: img.data })),
          { type: 'text' as const, text: promptText },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              visualSummary: { type: 'string' },
              detectedStyle: { type: 'string' },
              imagePrompt: { type: 'string' },
              videoPrompt: { type: 'string' },
              negativePrompt: { type: 'string' },
              cameraNotes: { type: 'string' },
              scenePrompts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    scene: { type: 'string' },
                    description: { type: 'string' },
                  },
                  required: ['scene', 'description'],
                },
              },
            },
            required: ['visualSummary', 'detectedStyle', 'imagePrompt', 'videoPrompt', 'negativePrompt', 'cameraNotes', 'scenePrompts'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      visualSummary: string;
      detectedStyle: string;
      imagePrompt: string;
      videoPrompt: string;
      negativePrompt: string;
      cameraNotes: string;
      scenePrompts: Array<{ scene: string; description: string }>;
    }>(interaction.output_text);

    res.json({
      ...data,
      model: usedModel,
      estimatedTokens: estimateTokens(promptText.length + images.length * 1000, JSON.stringify(data).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Format respons AI kurang rapi. Silakan klik analisis ulang.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 2.2: AI Prompt Enhancer
app.post('/api/ai/enhance-prompt', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = enhancePromptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input prompt tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { prompt, style, targetGenerator, focuses, aiModel } = parsed.data;
  const inputText = [
    `Prompt asli:\n"${prompt}"`,
    `Gaya visual target: ${style}`,
    `Model/platform target: ${targetGenerator}`,
    `Fokus peningkatan: ${focuses.join(', ')}`,
    'Tingkatkan struktur prompt, detail visual, konsistensi karakter, pencahayaan, komposisi, dan camera direction. Berikan 3 versi alternatif yang berbeda sudut pandang/mood. improvements dalam Bahasa Indonesia, prompt akhir dalam bahasa Inggris sinematik.',
  ].join('\n\n');

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah senior prompt engineer di AI CREATOR STUDIO by MR.DAY. Selalu balas strictly dalam JSON sesuai skema.',
        input: inputText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              enhancedPrompt: { type: 'string' },
              negativePrompt: { type: 'string' },
              improvements: { type: 'array', items: { type: 'string' } },
              alternatives: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    prompt: { type: 'string' },
                  },
                  required: ['label', 'prompt'],
                },
              },
            },
            required: ['enhancedPrompt', 'negativePrompt', 'improvements', 'alternatives'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      enhancedPrompt: string;
      negativePrompt: string;
      improvements: string[];
      alternatives: Array<{ label: string; prompt: string }>;
    }>(interaction.output_text);

    res.json({
      ...data,
      model: usedModel,
      estimatedTokens: estimateTokens(inputText.length, JSON.stringify(data).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Respons AI belum sesuai format. Silakan coba ulang.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 2.3: AI Narration Generator
app.post('/api/ai/generate-narration', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = generateNarrationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input narasi tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const {
    idea, genre, duration, wordCount, tone, emotion, audience, platform,
    structures, existingScript, revisionInstruction, aiModel,
  } = parsed.data;

  const isRevision = Boolean(existingScript && revisionInstruction);
  const inputText = isRevision
    ? [
        'Lakukan revisi terarah pada naskah narasi berikut tanpa merusak bagian yang sudah bagus.',
        `Instruksi revisi: ${revisionInstruction}`,
        `Genre: ${genre} | Platform: ${platform} | Gaya bahasa: ${tone} | Emosi: ${emotion}`,
        `Naskah saat ini:\n${existingScript}`,
      ].join('\n\n')
    : [
        'Tulis narasi Bahasa Indonesia yang sangat natural seperti manusia ngobrol langsung dengan teman/penonton (JANGAN kaku, JANGAN formal berlebihan, JANGAN repetitif, JANGAN seperti robot).',
        `Ide utama: ${idea}`,
        `Genre: ${genre} | Durasi: ${duration} (~${wordCount} kata)`,
        `Gaya bahasa: ${tone} | Emosi: ${emotion} | Penonton: ${audience} | Platform: ${platform}`,
        `Struktur wajib: ${structures.join(' -> ')}`,
      ].join('\n');

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah penulis naskah & storyteller papan atas di Indonesia. Gaya tulisanmu mengalir, hidup, dekat dengan penonton, enak dibacakan untuk voiceover. Balas strictly dalam JSON sesuai skema.',
        input: inputText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              script: { type: 'string' },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['label', 'text'],
                },
              },
              estimatedDuration: { type: 'string' },
            },
            required: ['title', 'script', 'sections', 'estimatedDuration'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      title: string;
      script: string;
      sections: Array<{ label: string; text: string }>;
      estimatedDuration: string;
    }>(interaction.output_text);

    const words = data.script.trim().split(/\s+/).filter(Boolean).length;
    res.json({
      ...data,
      estimatedWords: words,
      model: usedModel,
      estimatedTokens: estimateTokens(inputText.length, JSON.stringify(data).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Respons narasi belum sesuai format. Coba klik lagi.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 2.4: AI Narration Analyzer
app.post('/api/ai/analyze-narration', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = analyzeNarrationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Naskah tidak valid untuk dianalisis.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { script, genre, platform, aiModel } = parsed.data;
  const words = script.split(/\s+/).filter(Boolean).length;
  const estSeconds = Math.max(5, Math.round((words / 135) * 60));
  const estReadDuration =
    estSeconds < 60
      ? `~${estSeconds} detik`
      : `~${Math.floor(estSeconds / 60)} mnt ${estSeconds % 60} dtk`;

  const inputText = [
    `Analisis naskah narasi berikut secara objektif untuk genre "${genre}" di platform "${platform}".`,
    'Beri skor realistis 0-100 untuk setiap metrik.',
    `Naskah:\n${script}`,
  ].join('\n\n');

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah analis retensi penonton & script doctor profesional di Indonesia. Balas strictly dalam JSON sesuai skema.',
        input: inputText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overallScore: { type: 'integer' },
              scores: {
                type: 'object',
                properties: {
                  hookStrength: { type: 'integer' },
                  storytellingQuality: { type: 'integer' },
                  retentionPotential: { type: 'integer' },
                  emotionalImpact: { type: 'integer' },
                  naturalLanguage: { type: 'integer' },
                  clarity: { type: 'integer' },
                  pacing: { type: 'integer' },
                  ctaEffectiveness: { type: 'integer' },
                  originalityEstimate: { type: 'integer' },
                },
                required: [
                  'hookStrength', 'storytellingQuality', 'retentionPotential',
                  'emotionalImpact', 'naturalLanguage', 'clarity',
                  'pacing', 'ctaEffectiveness', 'originalityEstimate',
                ],
              },
              strengths: { type: 'array', items: { type: 'string' } },
              weaknesses: { type: 'array', items: { type: 'string' } },
              weakLines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    line: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['line', 'reason'],
                },
              },
              boringRiskSections: { type: 'array', items: { type: 'string' } },
              recommendations: { type: 'array', items: { type: 'string' } },
            },
            required: ['overallScore', 'scores', 'strengths', 'weaknesses', 'weakLines', 'boringRiskSections', 'recommendations'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      overallScore: number;
      scores: Record<string, number>;
      strengths: string[];
      weaknesses: string[];
      weakLines: Array<{ line: string; reason: string }>;
      boringRiskSections: string[];
      recommendations: string[];
    }>(interaction.output_text);

    const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
    const clampedScores: Record<string, number> = {};
    for (const [k, v] of Object.entries(data.scores || {})) {
      clampedScores[k] = clamp(v);
    }

    res.json({
      overallScore: clamp(data.overallScore),
      scores: clampedScores,
      strengths: data.strengths || [],
      weaknesses: data.weaknesses || [],
      weakLines: data.weakLines || [],
      boringRiskSections: data.boringRiskSections || [],
      recommendations: data.recommendations || [],
      estimatedWords: words,
      estimatedReadDuration: estReadDuration,
      disclaimer: 'Skor ini merupakan estimasi analitik AI berdasarkan pola bahasa dan struktur, bukan jaminan viralitas.',
      model: usedModel,
      estimatedTokens: estimateTokens(inputText.length, JSON.stringify(data).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Respons analisis belum sesuai format. Silakan coba lagi.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 2.5: AI Roasting Studio
app.post('/api/ai/roast', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = roastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input roasting tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { content, targetType, mode, aiModel } = parsed.data;
  const modePrompt =
    mode === 'brutal'
      ? 'Mode: BRUTAL ROAST. Kritik sangat tajam, jujur, sarkastis, lucu, dan menghibur tanpa basa-basi. Fokus 100% pada KARYA/KONSEP, dilarang keras menghina identitas pribadi pengguna.'
      : 'Mode: PROFESSIONAL ROAST. Kritik tegas, langsung pada inti masalah, objektif seperti creative director senior, penuh solusi praktis.';

  const inputText = [
    modePrompt,
    `Target yang dikritik: ${targetType}`,
    `Karya / konsep dari kreator:\n${content}`,
    'Berikan 3-4 masalah paling krusial beserta alasan kenapa itu buruk, dampaknya ke penonton, solusi konkret, dan contoh perbaikan nyata.',
  ].join('\n\n');

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah juri konten kreatif paling jujur di AI CREATOR STUDIO by MR.DAY. Balas dalam Bahasa Indonesia strictly mengikuti skema JSON.',
        input: inputText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              roastSummary: { type: 'string' },
              severity: { type: 'string', enum: ['ringan', 'sedang', 'berat', 'kritis'] },
              issues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    whyBad: { type: 'string' },
                    audienceImpact: { type: 'string' },
                    fix: { type: 'string' },
                    example: { type: 'string' },
                  },
                  required: ['title', 'whyBad', 'audienceImpact', 'fix', 'example'],
                },
              },
              quickWin: { type: 'string' },
            },
            required: ['headline', 'roastSummary', 'severity', 'issues', 'quickWin'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      headline: string;
      roastSummary: string;
      severity: 'ringan' | 'sedang' | 'berat' | 'kritis';
      issues: Array<{
        title: string;
        whyBad: string;
        audienceImpact: string;
        fix: string;
        example: string;
      }>;
      quickWin: string;
    }>(interaction.output_text);

    res.json({
      ...data,
      model: usedModel,
      estimatedTokens: estimateTokens(inputText.length, JSON.stringify(data).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Respons roasting belum sesuai format. Coba klik ulang.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 3.1: Single-Speaker Natural Text-to-Voice Over (Gemini 3.8 TTS, v1beta)
app.post('/api/ai/tts', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !audioAi) return;

  const parsed = singleTtsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input suara tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { text, voice, style, ttsModel } = parsed.data;

  try {
    const interaction = await audioAi.interactions.create({
      model: ttsModel,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: `${style}. Speak in natural Indonesian (id-ID) with human breathing, gentle intonation, zero robotic stiffness.`,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'id-ID',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        error: 'Model suara tidak mengembalikan audio. Coba teks lebih singkat atau ganti model suara.',
        code: 'EMPTY_AUDIO',
      });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      model: ttsModel,
      voice,
      estimatedTokens: estimateTokens(text.length, text.length * 4),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleGeminiError(error, res);
  }
});

// Phase 3.2: Multi-Character Podcast Script Generator (supports optional uploaded video frames)
app.post('/api/ai/podcast-dialogue', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = podcastScriptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input dialog tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { topic, speakers, turns, vibe, aiModel, images } = parsed.data;
  const roster = speakers.map((s) => `- ${s.name} (karakter: ${s.persona})`).join('\n');
  const textPrompt = [
    `Buat naskah obrolan podcast natural dalam Bahasa Indonesia seperti teman/rekan sendiri sedang ngobrol santai (BUKAN wawancara kaku, BUKAN berita formal).`,
    `Topik obrolan: ${topic}`,
    images && images.length > 0 ? 'Gunakan juga detail visual dari frame video yang dilampirkan sebagai bahan bahasan mereka.' : '',
    `Suasana: ${vibe}`,
    `Jumlah giliran bicara: sekitar ${turns} baris dialog pendek-menengah (enak didengar, saling menyahut).`,
    `Daftar karakter (gunakan nama persis seperti ini):\n${roster}`,
    'Selipkan ekspresi manusiawi yang natural seperti kata "eh", "nah", "bener banget", "jujur ya", "gila sih", serta tag napas/tawa halus seperti <breath> atau <laugh> secukupnya agar saat dirender menjadi suara terasa sangat hidup.',
  ].filter(Boolean).join('\n\n');

  const inputBlocks =
    images && images.length > 0
      ? [
          ...images.map((img) => ({ type: 'image' as const, mime_type: img.mimeType, data: img.data })),
          { type: 'text' as const, text: textPrompt },
        ]
      : textPrompt;

  try {
    const { interaction, usedModel } = await createInteractionWithFallback(
      {
        system_instruction: 'Kamu adalah penulis skrip podcast santai terbaik di Indonesia. Tulis dialog yang hidup, akrab, mengalir, dan terdengar seperti obrolan asli. Balas strictly dalam JSON sesuai skema.',
        input: inputBlocks,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              lines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    speaker: { type: 'string' },
                    text: { type: 'string' },
                    style: { type: 'string' },
                  },
                  required: ['speaker', 'text', 'style'],
                },
              },
            },
            required: ['title', 'lines'],
          },
        },
      },
      aiModel,
    );

    const data = parseJsonResponse<{
      title: string;
      lines: Array<{ speaker: string; text: string; style: string }>;
    }>(interaction.output_text);

    // Ensure every speaker matches an actual roster character
    const validNames = new Set(speakers.map((s) => s.name));
    const normalizedLines = (data.lines || []).slice(0, 16).map((l, idx) => ({
      speaker: validNames.has(l.speaker) ? l.speaker : speakers[idx % speakers.length].name,
      text: l.text.slice(0, 800),
      style: (l.style || 'Natural warm Indonesian conversational tone').slice(0, 220),
    }));

    res.json({
      title: data.title || `Podcast: ${topic.slice(0, 50)}`,
      lines: normalizedLines,
      model: usedModel,
      estimatedTokens: estimateTokens(textPrompt.length + (images?.length || 0) * 1000, JSON.stringify(normalizedLines).length),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'EMPTY_MODEL_JSON')) {
      res.status(502).json({ error: 'Format dialog belum rapi. Silakan coba buat ulang.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Phase 3.3: Multi-Character Podcast Audio Render (2 speakers native / 3-4 speakers seamless PCM->WAV concat)
app.post('/api/ai/podcast-tts', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !audioAi) return;

  const parsed = podcastRenderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data render podcast tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { speakers, lines, pauseMs } = parsed.data;
  const speakerVoiceMap = new Map<string, (typeof VOICE_IDS)[number]>();
  for (const s of speakers) {
    speakerVoiceMap.set(s.name, s.voice);
  }

  const uniqueSpeakersUsed = Array.from(new Set(lines.map((l) => l.speaker)));

  try {
    // Path A: Exactly 2 distinct speakers -> use native Gemini 3.8 Flash TTS dual-speaker conversation mode
    if (uniqueSpeakersUsed.length === 2) {
      const spA = uniqueSpeakersUsed[0];
      const spB = uniqueSpeakersUsed[1];
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: lines.map((line) => ({
          type: 'text' as const,
          text: `${line.speaker}: ${line.text}`,
          annotations: [
            {
              type: 'speech_metadata' as const,
              speaker: line.speaker,
              style: `${line.style}. Natural Indonesian (id-ID) podcast banter like chatting with a close friend.`,
            },
          ],
        })),
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: spA, voice: speakerVoiceMap.get(spA) || 'Puck' },
              { speaker: spB, voice: speakerVoiceMap.get(spB) || 'Kore' },
            ],
          },
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Gagal merender audio podcast 2 karakter.', code: 'EMPTY_AUDIO' });
        return;
      }

      const totalChars = lines.reduce((sum, l) => sum + l.text.length, 0);
      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: 'gemini-3.8-flash-tts',
        speakersCount: 2,
        estimatedTokens: estimateTokens(totalChars, totalChars * 5),
        generatedAt: new Date().toISOString(),
      });
      return;
    }

    // Path B: 1, 3, or 4 characters -> render each line as raw 24kHz L16 PCM, insert natural pause, wrap once as WAV
    const pcmChunks: Buffer[] = [];
    const silenceBytes = Math.round((24000 * pauseMs) / 1000) * 2; // 16-bit mono = 2 bytes/sample
    const silenceBuf = Buffer.alloc(silenceBytes);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const assignedVoice = speakerVoiceMap.get(line.speaker) || VOICE_IDS[i % VOICE_IDS.length];

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: line.text,
            annotations: [
              {
                type: 'speech_metadata',
                style: `${line.style}. Natural Indonesian (id-ID) conversational podcast tone.`,
              },
            ],
          },
        ],
        response_format: {
          type: 'audio',
          mime_type: 'audio/l16',
          sample_rate: 24000,
        },
        generation_config: {
          speech_config: [
            {
              language: 'id-ID',
              voice: assignedVoice,
            },
          ],
        },
        store: false,
      });

      const chunkData = interaction.output_audio?.data;
      if (chunkData) {
        pcmChunks.push(Buffer.from(chunkData, 'base64'));
        if (i < lines.length - 1 && silenceBytes > 0) {
          pcmChunks.push(silenceBuf);
        }
      }
    }

    if (pcmChunks.length === 0) {
      res.status(502).json({ error: 'Tidak ada potongan audio yang berhasil dirender.', code: 'EMPTY_AUDIO' });
      return;
    }

    const combinedWav = wrapPcmAsWav(Buffer.concat(pcmChunks), 24000, 1, 16);
    const totalChars = lines.reduce((sum, l) => sum + l.text.length, 0);
    res.json({
      audioBase64: combinedWav.toString('base64'),
      mimeType: 'audio/wav',
      model: 'gemini-3.8-flash-lite-tts',
      speakersCount: uniqueSpeakersUsed.length,
      estimatedTokens: estimateTokens(totalChars, totalChars * 5),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleGeminiError(error, res);
  }
});

// Phase 5 Preview (requested now): Content Keyword Research with Google Search Grounding + Video Upload
app.post('/api/ai/keyword-research', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  if (!guardAiRequest(req, res) || !ai) return;

  const parsed = keywordResearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input keyword tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }

  const { topic, platform, aiModel, images, sourceType } = parsed.data;
  const hasImages = Boolean(images && images.length > 0);
  if (!topic && !hasImages) {
    res.status(400).json({
      error: 'Masukkan topik/ide konten atau unggah gambar/video terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const promptText = [
    `Lakukan riset keyword SEO & strategi konten berbahasa Indonesia untuk platform: ${platform}.`,
    topic ? `Topik / deskripsi dari kreator: ${topic}` : 'Identifikasi topik utama dari frame video/gambar yang diunggah.',
    hasImages ? `Referensi visual dilampirkan (${sourceType === 'video' ? `${images!.length} frame video` : `${images!.length} gambar`}).` : '',
    'Gunakan pencarian Google untuk melihat tren/topik nyata yang relevan saat ini.',
    'ATURAN KETAT: Jangan pernah mengarang angka volume pencarian pasti (seperti "120.000 pencarian/bulan") karena API tidak menyediakan volume eksak.',
    'Balas HANYA dalam JSON valid (tanpa teks tambahan di luar JSON) dengan struktur:',
    '{ "topicSummary": string, "searchIntent": string, "primaryKeywords": string[], "longTailKeywords": string[], "contentGaps": string[], "titleSuggestions": string[], "hashtagSuggestions": string[], "descriptionDraft": string, "tags": string[], "competitionNote": string, "trendSummary": string }',
  ].filter(Boolean).join('\n');

  const inputBlocks = hasImages
    ? [
        ...images!.map((img) => ({ type: 'image' as const, mime_type: img.mimeType, data: img.data })),
        { type: 'text' as const, text: promptText },
      ]
    : promptText;

  try {
    let usedGroundedSearch = false;
    let usedModel: FreeModelId = aiModel;
    let raw = '';
    const sources: Array<{ title: string; url: string }> = [];
    const seenUrls = new Set<string>();

    // Try Google Search grounding first; gracefully fall back if free-tier grounding quota is exhausted
    try {
      const grounded = await ai.interactions.create({
        model: aiModel,
        system_instruction: 'Kamu adalah spesialis SEO YouTube/TikTok/Reels di Indonesia. Balas strictly dalam JSON valid tanpa markdown tambahan. Jangan mengarang angka volume pencarian.',
        input: inputBlocks,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      usedGroundedSearch = true;
      raw = (grounded.output_text || '').trim();
      for (const step of grounded.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                  try {
                    const parsedUrl = new URL(ann.url);
                    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') continue;
                    seenUrls.add(ann.url);
                    sources.push({ title: ann.title || ann.url, url: parsedUrl.toString() });
                  } catch {
                    continue;
                  }
                }
              }
            }
          }
        }
      }
    } catch (searchErr) {
      if (!isTransientOrQuotaError(searchErr)) {
        const errStatus = (searchErr as { status?: number })?.status;
        if (errStatus !== 403 && errStatus !== 400) {
          throw searchErr;
        }
      }
      console.warn('Google Search grounding unavailable on current quota; falling back to structured AI analysis.');

      const fallback = await createInteractionWithFallback(
        {
          system_instruction: 'Kamu adalah spesialis SEO YouTube/TikTok/Reels di Indonesia. Balas strictly dalam JSON sesuai skema. Jangan pernah mengarang angka volume pencarian pasti.',
          input: inputBlocks,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                topicSummary: { type: 'string' },
                searchIntent: { type: 'string' },
                primaryKeywords: { type: 'array', items: { type: 'string' } },
                longTailKeywords: { type: 'array', items: { type: 'string' } },
                contentGaps: { type: 'array', items: { type: 'string' } },
                titleSuggestions: { type: 'array', items: { type: 'string' } },
                hashtagSuggestions: { type: 'array', items: { type: 'string' } },
                descriptionDraft: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                competitionNote: { type: 'string' },
                trendSummary: { type: 'string' },
              },
              required: [
                'topicSummary',
                'searchIntent',
                'primaryKeywords',
                'longTailKeywords',
                'contentGaps',
                'titleSuggestions',
                'hashtagSuggestions',
                'descriptionDraft',
                'tags',
                'competitionNote',
                'trendSummary',
              ],
            },
          },
        },
        aiModel,
      );
      usedModel = fallback.usedModel;
      raw = (fallback.interaction.output_text || '').trim();
    }

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(502).json({
        error: 'Hasil riset keyword belum terformat sempurna. Silakan coba klik cari ulang.',
        code: 'BAD_MODEL_JSON',
      });
      return;
    }

    const data = JSON.parse(jsonMatch[0]) as {
      topicSummary: string;
      searchIntent: string;
      primaryKeywords: string[];
      longTailKeywords: string[];
      contentGaps: string[];
      titleSuggestions: string[];
      hashtagSuggestions: string[];
      descriptionDraft: string;
      tags: string[];
      competitionNote: string;
      trendSummary: string;
    };

    res.json({
      topicSummary: data.topicSummary || '',
      searchIntent: data.searchIntent || '',
      primaryKeywords: data.primaryKeywords || [],
      longTailKeywords: data.longTailKeywords || [],
      contentGaps: data.contentGaps || [],
      titleSuggestions: data.titleSuggestions || [],
      hashtagSuggestions: data.hashtagSuggestions || [],
      descriptionDraft: data.descriptionDraft || '',
      tags: data.tags || [],
      competitionNote: data.competitionNote || '',
      trendSummary: data.trendSummary || '',
      sources: sources.slice(0, 8),
      dataSourceLabel: usedGroundedSearch && sources.length > 0
        ? 'Google Search Grounding (estimasi AI + sumber web)'
        : 'Analisis AI (estimasi kualitatif; pencarian web langsung sedang mencapai batas kuota)',
      fetchedAt: new Date().toISOString(),
      model: usedModel,
      estimatedTokens: estimateTokens(promptText.length + (images?.length || 0) * 1000, raw.length),
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      res.status(502).json({ error: 'Respons keyword belum sesuai format JSON. Silakan ulangi.', code: 'BAD_MODEL_JSON' });
      return;
    }
    handleGeminiError(error, res);
  }
});

// Malformed JSON error handler
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Format JSON tidak valid.', code: 'BAD_JSON' });
    return;
  }
  next(err);
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI CREATOR STUDIO by MR.DAY server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
