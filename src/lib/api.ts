import { authFetch } from './firebase';
import type { FreeModelId, ServerHealthStatus, VoiceId } from '../types/studio';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    const err = new Error(data.error || 'Gagal memproses permintaan AI.');
    (err as Error & { code?: string; status?: number }).code = data.code;
    (err as Error & { code?: string; status?: number }).status = res.status;
    throw err;
  }

  return data;
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  const start = performance.now();
  const res = await fetch('/api/health', { cache: 'no-store' });
  const latencyMs = Math.max(1, Math.round(performance.now() - start));
  if (!res.ok) {
    throw new Error('Server backend tidak merespons.');
  }
  const data = (await res.json()) as Omit<ServerHealthStatus, 'latencyMs'>;
  return { ...data, latencyMs };
}

export interface ReferencePromptResponse {
  visualSummary: string;
  detectedStyle: string;
  imagePrompt: string;
  videoPrompt: string;
  negativePrompt: string;
  cameraNotes: string;
  scenePrompts: Array<{ scene: string; description: string }>;
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestReferencePrompt(payload: {
  images: Array<{ mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }>;
  sourceType: 'image' | 'video';
  style: string;
  detailLevel: 'ringkas' | 'standar' | 'sangat_detail';
  targetGenerator: string;
  extraNote: string;
  aiModel: FreeModelId;
}) {
  return postJson<ReferencePromptResponse>('/api/ai/reference-prompt', payload);
}

export interface EnhancePromptResponse {
  enhancedPrompt: string;
  negativePrompt: string;
  improvements: string[];
  alternatives: Array<{ label: string; prompt: string }>;
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestEnhancePrompt(payload: {
  prompt: string;
  style: string;
  targetGenerator: string;
  focuses: string[];
  aiModel: FreeModelId;
}) {
  return postJson<EnhancePromptResponse>('/api/ai/enhance-prompt', payload);
}

export interface GenerateNarrationResponse {
  title: string;
  script: string;
  sections: Array<{ label: string; text: string }>;
  estimatedWords: number;
  estimatedDuration: string;
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestGenerateNarration(payload: {
  idea: string;
  genre: string;
  duration: string;
  wordCount: number;
  tone: string;
  emotion: string;
  audience: string;
  platform: string;
  structures: string[];
  existingScript?: string;
  revisionInstruction?: string;
  aiModel: FreeModelId;
}) {
  return postJson<GenerateNarrationResponse>('/api/ai/generate-narration', payload);
}

export interface AnalyzeNarrationResponse {
  overallScore: number;
  scores: {
    hookStrength: number;
    storytellingQuality: number;
    retentionPotential: number;
    emotionalImpact: number;
    naturalLanguage: number;
    clarity: number;
    pacing: number;
    ctaEffectiveness: number;
    originalityEstimate: number;
  };
  strengths: string[];
  weaknesses: string[];
  weakLines: Array<{ line: string; reason: string }>;
  boringRiskSections: string[];
  recommendations: string[];
  estimatedWords: number;
  estimatedReadDuration: string;
  disclaimer: string;
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestAnalyzeNarration(payload: {
  script: string;
  genre: string;
  platform: string;
  aiModel: FreeModelId;
}) {
  return postJson<AnalyzeNarrationResponse>('/api/ai/analyze-narration', payload);
}

export interface RoastResponse {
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
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestRoast(payload: {
  content: string;
  targetType:
    | 'narasi'
    | 'hook'
    | 'storytelling'
    | 'video'
    | 'thumbnail'
    | 'judul'
    | 'pacing'
    | 'visual'
    | 'cta'
    | 'retention';
  mode: 'brutal' | 'professional';
  aiModel: FreeModelId;
}) {
  return postJson<RoastResponse>('/api/ai/roast', payload);
}

// ---------- Phase 3: Voice Over & Multi-Character Podcast ----------

export interface TtsAudioResponse {
  audioBase64: string;
  mimeType: string;
  model: string;
  voice?: VoiceId;
  speakersCount?: number;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestSingleTts(payload: {
  text: string;
  voice: VoiceId;
  style: string;
  ttsModel: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';
}) {
  return postJson<TtsAudioResponse>('/api/ai/tts', payload);
}

export interface PodcastSpeakerInput {
  name: string;
  voice: VoiceId;
  persona: string;
}

export interface PodcastLineItem {
  speaker: string;
  text: string;
  style: string;
}

export interface PodcastScriptResponse {
  title: string;
  lines: PodcastLineItem[];
  model: FreeModelId;
  estimatedTokens: number;
  generatedAt: string;
}

export function requestPodcastScript(payload: {
  topic: string;
  speakers: PodcastSpeakerInput[];
  turns: number;
  vibe: string;
  aiModel: FreeModelId;
  images?: Array<{ mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }>;
}) {
  return postJson<PodcastScriptResponse>('/api/ai/podcast-dialogue', payload);
}

export function requestPodcastRender(payload: {
  speakers: PodcastSpeakerInput[];
  lines: PodcastLineItem[];
  pauseMs: number;
}) {
  return postJson<TtsAudioResponse>('/api/ai/podcast-tts', payload);
}

// ---------- Keyword Research (with Google Search grounding & Video upload) ----------

export interface KeywordResearchResponse {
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
  sources: Array<{ title: string; url: string }>;
  dataSourceLabel: string;
  fetchedAt: string;
  model: FreeModelId;
  estimatedTokens: number;
}

export function requestKeywordResearch(payload: {
  topic: string;
  platform: string;
  aiModel: FreeModelId;
  images?: Array<{ mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }>;
  sourceType?: 'text' | 'image' | 'video';
}) {
  return postJson<KeywordResearchResponse>('/api/ai/keyword-research', payload);
}
