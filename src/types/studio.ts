import type { Timestamp } from 'firebase/firestore';

export type StudioCategory =
  | 'prompt'
  | 'narration'
  | 'audio'
  | 'character'
  | 'storyboard'
  | 'animation'
  | 'analysis'
  | 'keyword'
  | 'roast';

export type ActivityStatus = 'success' | 'warning' | 'error';
export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export type FreeModelId = 'gemini-3.5-flash-lite' | 'gemini-helium' | 'gemini-4-hydrogen';

export interface FreeModelOption {
  id: FreeModelId;
  label: string;
  tagline: string;
}

export const FREE_AI_MODELS: FreeModelOption[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini Flash Lite',
    tagline: 'Tercepat (~2–4 dtk, rekomendasi)',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    tagline: 'Seimbang & multimodal (lebih lambat)',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini Hydrogen',
    tagline: 'Analisis mendalam (paling lambat)',
  },
];

// Supported Gemini 3.8 TTS free-tier voices
export type VoiceId = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface VoiceCharacterPreset {
  id: VoiceId;
  name: string;
  gender: 'Pria' | 'Wanita';
  vibe: string;
  defaultStyle: string;
}

export const VOICE_PRESETS: VoiceCharacterPreset[] = [
  {
    id: 'Puck',
    name: 'Puck (Pria Santai)',
    gender: 'Pria',
    vibe: 'Ramah, ekspresif, cocok ngobrol akrab & host podcast',
    defaultStyle: 'Warm, relaxed conversational Indonesian, like chatting naturally with a close friend',
  },
  {
    id: 'Kore',
    name: 'Kore (Wanita Natural)',
    gender: 'Wanita',
    vibe: 'Jelas, hangat, mengalir, pas untuk storytelling & co-host',
    defaultStyle: 'Natural, friendly Indonesian conversational voice, expressive and easy to listen to',
  },
  {
    id: 'Charon',
    name: 'Charon (Pria Dalam)',
    gender: 'Pria',
    vibe: 'Kalem, berat, cocok dokumenter, misteri, & opini serius',
    defaultStyle: 'Calm, grounded, thoughtful conversational Indonesian with steady pacing',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr (Wanita Ceria)',
    gender: 'Wanita',
    vibe: 'Ringan, antusias, pas untuk konten edukasi & reaksi seru',
    defaultStyle: 'Upbeat, bright, authentic Indonesian friendly tone like talking to a buddy',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir (Pria Tegas)',
    gender: 'Pria',
    vibe: 'Berenergi, tegas, pas untuk hook kuat & debat podcast',
    defaultStyle: 'Engaging, energetic, confident Indonesian conversational speaker',
  },
];

export const VOICE_EMOTIONS = [
  {
    id: 'ngobrol_santai',
    label: 'Ngobrol Santai',
    style: 'Very natural, relaxed conversational Indonesian, like chatting casually with a close friend or coworker, gentle warmth and natural rhythm',
  },
  {
    id: 'antusias',
    label: 'Antusias & Seru',
    style: 'Excited, expressive, bright conversational Indonesian, lively storytelling energy',
  },
  {
    id: 'dramatis',
    label: 'Dramatis',
    style: 'Dramatic, cinematic, suspenseful Indonesian storyteller voice with natural pauses',
  },
  {
    id: 'misterius',
    label: 'Misterius',
    style: 'Mysterious, slightly hushed, intriguing Indonesian storytelling tone',
  },
  {
    id: 'tenang',
    label: 'Tenang & Akrab',
    style: 'Calm, soothing, reassuring conversational Indonesian voice',
  },
  {
    id: 'serius',
    label: 'Serius & Tajam',
    style: 'Serious, articulate, candid Indonesian discussion host tone',
  },
  {
    id: 'sedih',
    label: 'Haru / Emosional',
    style: 'Empathy-filled, heartfelt, softly emotional conversational Indonesian voice',
  },
  {
    id: 'sarkas',
    label: 'Lucu & Sarkas',
    style: 'Playful, witty, slightly sarcastic Indonesian banter like joking with friends',
  },
] as const;

export const STUDIO_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  BIO_MAX: 300,
  STYLE_MAX: 60,
  TONE_MAX: 60,
  TITLE_MAX: 140,
  CONTENT_MAX: 20000,
  FOLDER_MAX: 60,
  TAGS_MAX_COUNT: 10,
  TAG_LENGTH_MAX: 40,
  NOTES_MAX: 1000,
  MODULE_MAX: 60,
  MODEL_MAX: 60,
  SUMMARY_MAX: 240,
  ACTION_MAX: 80,
  NOTIFICATION_TITLE_MAX: 100,
  NOTIFICATION_MESSAGE_MAX: 400,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export const CATEGORY_LABELS: Record<StudioCategory, string> = {
  prompt: 'Prompt',
  narration: 'Narasi',
  audio: 'Audio',
  character: 'Karakter',
  storyboard: 'Storyboard',
  animation: 'Animasi',
  analysis: 'Analisis',
  keyword: 'Keyword',
  roast: 'Roasting',
};

export const VISUAL_STYLES = [
  'Realistic Cinematic',
  '3D Animation',
  '3D Pixar-inspired',
  'Anime',
  'Horror Cinematic',
  'Dark Fantasy',
  'Documentary',
  'Motion Graphics',
  'Hyper Realistic',
  'Cartoon',
  'Photography',
] as const;

export const NARRATION_GENRES = [
  'Storytelling',
  'Cerita Horor',
  'Edukasi',
  'Berita',
  'Dokumenter',
  'Motivasi',
  'Komedi',
  'YouTube Shorts',
  'Video Panjang',
] as const;

export const NARRATION_TONES = [
  'Santai & Natural',
  'Dramatis & Emosional',
  'Misterius & Tegang',
  'Edukasi Mengalir',
  'Humoris & Tajam',
  'Profesional Ringkas',
] as const;

export const NARRATION_EMOTIONS = [
  'Penasaran',
  'Tegang',
  'Haru',
  'Semangat',
  'Santai',
  'Serius',
  'Lucu',
] as const;

export const NARRATION_PLATFORMS = [
  'YouTube Shorts',
  'TikTok',
  'Instagram Reels',
  'YouTube Panjang',
  'Podcast / Audio',
] as const;

export const NARRATION_STRUCTURES = [
  'Strong Hook',
  'Problem',
  'Conflict',
  'Development',
  'Twist atau Solusi',
  'CTA',
  'Suspense Ending',
] as const;

export const TARGET_GENERATORS = [
  'Umum (Image & Video)',
  'Midjourney',
  'Flux',
  'Google Imagen',
  'Veo / Video AI',
  'Kling / Runway',
] as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  bio: string;
  preferredStyle: string;
  preferredTone: string;
  totalPrompts: number;
  totalNarrations: number;
  totalAudios: number;
  totalProjects: number;
  totalFavorites: number;
  totalTokensUsed: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastSyncAt: Timestamp | null;
}

export interface StudioItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: StudioCategory;
  folder: string;
  tags: string[];
  isFavorite: boolean;
  sourceModule: string;
  modelUsed: string;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: string;
  module: string;
  summary: string;
  tokensUsed: number;
  status: ActivityStatus;
  createdAt: Timestamp | null;
}

export interface StudioNotification {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: Timestamp | null;
}

export interface ServerHealthStatus {
  status: 'ok' | 'error';
  service: string;
  phase: number;
  timestamp: string;
  aiConfigured: boolean;
  defaultModel: FreeModelId;
  availableModels?: FreeModelId[];
  ttsModels?: string[];
  uptimeSeconds: number;
  latencyMs: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: NotificationType;
}

export type ActiveRoute =
  | 'dashboard'
  | 'prompt-finder'
  | 'prompt-enhancer'
  | 'narration'
  | 'voice-studio'
  | 'keywords'
  | 'roasting'
  | 'library'
  | 'notifications'
  | 'settings';

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Baru saja';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const clean = part.trim().slice(0, STUDIO_LIMITS.TAG_LENGTH_MAX);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= STUDIO_LIMITS.TAGS_MAX_COUNT) break;
  }
  return result;
}
