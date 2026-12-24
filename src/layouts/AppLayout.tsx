import { useState } from 'react';
import {
  LayoutGrid,
  ImagePlus,
  Wand2,
  PenTool,
  Flame,
  Bookmark,
  Bell,
  Settings,
  Menu,
  X,
  LogOut,
  Plus,
  Mic,
  Search,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStudio } from '../contexts/StudioContext';
import type { ActiveRoute } from '../types/studio';

interface AppLayoutProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  onOpenNewItem: () => void;
  children: React.ReactNode;
}

const CREATE_NAV: Array<{ id: ActiveRoute; label: string; icon: typeof LayoutGrid }> = [
  { id: 'dashboard', label: 'Studio', icon: LayoutGrid },
  { id: 'prompt-finder', label: 'Prompt Finder', icon: ImagePlus },
  { id: 'prompt-enhancer', label: 'Prompt Enhancer', icon: Wand2 },
  { id: 'narration', label: 'Narasi & Analisis', icon: PenTool },
  { id: 'voice-studio', label: 'Voice & Podcast', icon: Mic },
  { id: 'keywords', label: 'Riset Keyword', icon: Search },
  { id: 'roasting', label: 'Roasting Studio', icon: Flame },
  { id: 'library', label: 'Tersimpan', icon: Bookmark },
];

const SYSTEM_NAV: Array<{ id: ActiveRoute; label: string; icon: typeof Bell }> = [
  { id: 'notifications', label: 'Notifikasi', icon: Bell },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  dashboard: 'Studio',
  'prompt-finder': 'Prompt Finder',
  'prompt-enhancer': 'Prompt Enhancer',
  narration: 'Narasi & Analisis',
  'voice-studio': 'Voice & Podcast',
  keywords: 'Riset Keyword',
  roasting: 'Roasting Studio',
  library: 'Tersimpan',
  notifications: 'Notifikasi',
  settings: 'Pengaturan',
};

export function AppLayout({
  activeRoute,
  onNavigate,
  onOpenNewItem,
  children,
}: AppLayoutProps) {
  const { user, profile, signOutUser } = useAuth();
  const { unreadNotificationsCount } = useStudio();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = profile?.displayName || user?.displayName || 'Kreator';
  const email = profile?.email || user?.email || '';
  const photoURL = profile?.photoURL || user?.photoURL || '';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleNav = (route: ActiveRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const renderNavButton = (item: { id: ActiveRoute; label: string; icon: typeof LayoutGrid }) => {
    const Icon = item.icon;
    const isActive = activeRoute === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNav(item.id)}
        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
          isActive
            ? 'bg-[#9370FF]/14 text-[#F2F1FA] border border-[#9370FF]/25'
            : 'text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.03] border border-transparent'
        }`}
        aria-current={isActive ? 'page' : undefined}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#9370FF]' : 'text-[#85869D]'}`} />
          <span className="truncate">{item.label}</span>
        </span>
        {item.id === 'notifications' && unreadNotificationsCount > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-[#D77CFF] font-medium shrink-0">
            {unreadNotificationsCount}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-5 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9370FF] rounded"
        >
          <span className="font-display font-bold text-base tracking-[0.04em] text-[#F2F1FA] block whitespace-nowrap">
            AI CREATOR STUDIO
          </span>
          <span className="text-[11px] text-[#85869D] tracking-[0.12em] uppercase mt-0.5 block">
            Created by MR.DAY
          </span>
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col justify-between overflow-y-auto" aria-label="Navigasi utama">
        <div className="space-y-1">{CREATE_NAV.map(renderNavButton)}</div>
        <div className="space-y-1 pt-4 mt-4 border-t border-white/[0.06]">
          {SYSTEM_NAV.map(renderNavButton)}
        </div>
      </nav>

      <div className="p-4 border-t border-white/[0.06]">
        <div className="flex items-center gap-3 px-2 py-1.5">
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#1C1F33] border border-white/10 flex items-center justify-center text-xs font-semibold text-[#F2F1FA] shrink-0">
              {initials || 'K'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#F2F1FA] truncate">{displayName}</p>
            <p className="text-[11px] text-[#85869D] truncate">{email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A12] text-[#F2F1FA] flex">
      <aside className="hidden lg:block w-[248px] shrink-0 bg-[#0E0F19] border-r border-white/[0.06] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-[#0E0F19] border-r border-white/[0.08] h-full flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] cursor-pointer"
              aria-label="Tutup navigasi"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 bg-[#090A12]/88 backdrop-blur-md border-b border-white/[0.06] flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.04] cursor-pointer shrink-0"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-medium text-sm text-[#F2F1FA] truncate">
              {ROUTE_TITLES[activeRoute]}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenNewItem}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Simpan Karya
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
