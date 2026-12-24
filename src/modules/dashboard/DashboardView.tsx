import {
  ImagePlus,
  Wand2,
  PenTool,
  Mic,
  Search,
  Flame,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { StudioImage } from '../../components/StudioImage';
import {
  FREE_AI_MODELS,
  CATEGORY_LABELS,
  formatRelativeTime,
  type ActiveRoute,
} from '../../types/studio';

const HERO_IMAGE = '/src/assets/images/studio_hero_backdrop_1798089667441.jpg';

interface DashboardViewProps {
  onNavigate: (route: ActiveRoute) => void;
  onOpenNewItem: () => void;
}

const TOOLS: Array<{
  route: ActiveRoute;
  title: string;
  desc: string;
  icon: typeof ImagePlus;
  accent: string;
}> = [
  {
    route: 'prompt-finder',
    title: 'Prompt Finder',
    desc: 'Upload gambar atau video untuk diubah jadi prompt detail, negative prompt, dan scene.',
    icon: ImagePlus,
    accent: 'text-[#9370FF]',
  },
  {
    route: 'prompt-enhancer',
    title: 'Prompt Enhancer',
    desc: 'Perkuat prompt sederhana dengan pencahayaan, lensa, dan 3 versi alternatif.',
    icon: Wand2,
    accent: 'text-[#D77CFF]',
  },
  {
    route: 'narration',
    title: 'Narasi & Analisis',
    desc: 'Tulis narasi natural, cek skor retensi otomatis, dan revisi hook dalam satu klik.',
    icon: PenTool,
    accent: 'text-emerald-400',
  },
  {
    route: 'voice-studio',
    title: 'Voice & Podcast',
    desc: 'Text-to-voice natural ala ngobrol dan render podcast multi-karakter + SRT.',
    icon: Mic,
    accent: 'text-sky-400',
  },
  {
    route: 'keywords',
    title: 'Riset Keyword',
    desc: 'Cari keyword & tag trending dari web langsung dari topik atau upload video.',
    icon: Search,
    accent: 'text-amber-400',
  },
  {
    route: 'roasting',
    title: 'Roasting Studio',
    desc: 'Kritik tajam mode Brutal atau Professional lengkap dengan contoh perbaikan.',
    icon: Flame,
    accent: 'text-rose-400',
  },
];

export function DashboardView({ onNavigate, onOpenNewItem }: DashboardViewProps) {
  const { profile, user } = useAuth();
  const {
    items,
    loadingData,
    serverHealth,
    healthLoading,
    lastSyncedAt,
    computedStats,
    refreshHealth,
  } = useStudio();

  const firstName = (profile?.displayName || user?.displayName || 'Kreator').split(/\s+/)[0];
  const serverOnline = serverHealth?.status === 'ok';
  const aiReady = Boolean(serverHealth?.aiConfigured);

  return (
    <div className="space-y-8">
      {/* Compact Hero */}
      <section className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121421]">
        <div className="relative min-h-[190px] sm:min-h-[210px] flex flex-col justify-end p-6 sm:p-8">
          <StudioImage
            src={HERO_IMAGE}
            alt="Ruang kerja kreatif AI Creator Studio"
            fallbackTitle="AI CREATOR STUDIO"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#090A12]/95 via-[#090A12]/80 to-[#090A12]/35"
            aria-hidden="true"
          />
          <div className="relative max-w-2xl">
            <p className="text-xs text-[#C8C7DA] mb-2">
              AI CREATOR STUDIO · Created by MR.DAY
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#F2F1FA]">
              Mau bikin apa hari ini, {firstName}?
            </h1>
            <p className="text-sm text-[#C8C7DA] mt-2 max-w-lg leading-relaxed">
              Pilih alat kreatif di bawah ini. Semua terhubung dengan {FREE_AI_MODELS.length + 2} model AI teks & suara gratis siap pakai.
            </p>
          </div>
        </div>
      </section>

      {/* Direct 6-Tool Launcher (Balanced 3x2 Grid) */}
      <section aria-label="Alat kreatif utama">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.route}
                type="button"
                onClick={() => onNavigate(tool.route)}
                className="studio-surface studio-surface-hover rounded-2xl p-5 text-left flex flex-col justify-between min-h-[156px] cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <Icon className={`w-5 h-5 ${tool.accent}`} />
                  <ArrowUpRight className="w-4 h-4 text-[#62647A]" />
                </div>
                <div className="mt-5">
                  <h2 className="font-display text-base font-semibold text-[#F2F1FA]">
                    {tool.title}
                  </h2>
                  <p className="text-xs text-[#85869D] mt-1.5 leading-relaxed">{tool.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Metrics + Free AI Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Saved Works */}
        <section className="lg:col-span-7 studio-surface rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-semibold text-[#F2F1FA]">
              Karya Terbaru
            </h2>
            <div className="flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={onOpenNewItem}
                className="text-[#85869D] hover:text-[#F2F1FA] cursor-pointer whitespace-nowrap"
              >
                + Tambah
              </button>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="text-[#9370FF] hover:text-[#D77CFF] font-medium cursor-pointer whitespace-nowrap"
              >
                Semua ({items.length})
              </button>
            </div>
          </div>

          {loadingData ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#85869D]">Belum ada karya tersimpan.</p>
              <p className="text-xs text-[#62647A] mt-1">
                Coba Prompt Finder atau Narasi & Analisis di atas, lalu klik Simpan.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {items.slice(0, 5).map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F2F1FA] truncate">{item.title}</p>
                    <p className="text-xs text-[#85869D] mt-0.5 truncate">
                      {CATEGORY_LABELS[item.category]} · {item.modelUsed}
                    </p>
                  </div>
                  <span className="text-xs text-[#62647A] tabular-nums whitespace-nowrap shrink-0">
                    {formatRelativeTime(item.updatedAt?.toDate() || item.createdAt?.toDate() || null)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Simple Stats & Free AI Models Available */}
        <section className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-px bg-white/[0.06] rounded-2xl overflow-hidden border border-white/[0.06]">
            {[
              { label: 'Total Prompt', value: computedStats.totalPrompts },
              { label: 'Total Narasi', value: computedStats.totalNarrations },
              { label: 'Konten Favorit', value: computedStats.totalFavorites },
              { label: 'Token Terpakai', value: computedStats.totalTokensUsed },
            ].map((s) => (
              <div key={s.label} className="bg-[#121421] p-4">
                <p className="text-xs text-[#85869D]">{s.label}</p>
                <p className="font-display text-2xl font-semibold text-[#F2F1FA] tabular-nums mt-1">
                  {s.value.toLocaleString('id-ID')}
                </p>
              </div>
            ))}
          </div>

          <div className="studio-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F2F1FA]">Model AI Gratis Tersedia</p>
              <button
                type="button"
                onClick={() => void refreshHealth()}
                disabled={healthLoading}
                className="inline-flex items-center gap-1 text-[11px] text-[#85869D] hover:text-[#F2F1FA] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${healthLoading ? 'animate-spin' : ''}`} />
                {serverOnline && aiReady ? 'Aktif' : 'Cek'}
              </button>
            </div>
            <ul className="space-y-2 text-xs">
              {FREE_AI_MODELS.map((m) => (
                <li key={m.id} className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-[#E5E4F0]">{m.label}</span>
                  <span className="text-[#85869D] text-right truncate">{m.tagline}</span>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-[#E5E4F0]">Gemini 3.8 Flash TTS</span>
                <span className="text-[#85869D] text-right truncate">Voice over & podcast ekspresif</span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-[#E5E4F0]">Gemini 3.8 Flash Lite TTS</span>
                <span className="text-[#85869D] text-right truncate">Render audio cepat multi-suara</span>
              </li>
            </ul>
            <p className="text-[11px] text-[#62647A] pt-2 border-t border-white/[0.06] tabular-nums">
              Server {serverOnline ? `terhubung (${serverHealth?.latencyMs || 0} ms)` : 'offline'} · Sinkron {formatRelativeTime(lastSyncedAt)}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
