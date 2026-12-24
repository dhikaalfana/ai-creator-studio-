import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { StudioProvider, useStudio } from './contexts/StudioContext';
import { AppLayout } from './layouts/AppLayout';
import { LandingView } from './modules/landing/LandingView';
import { AuthView } from './modules/auth/AuthView';
import { DashboardView } from './modules/dashboard/DashboardView';
import { PromptFinderView } from './modules/prompt-finder/PromptFinderView';
import { PromptEnhancerView } from './modules/prompt-enhancer/PromptEnhancerView';
import { NarrationStudioView } from './modules/narration/NarrationStudioView';
import { VoiceStudioView } from './modules/voice-studio/VoiceStudioView';
import { KeywordResearchView } from './modules/keywords/KeywordResearchView';
import { RoastingStudioView } from './modules/roasting/RoastingStudioView';
import { LibraryView } from './modules/favorites/LibraryView';
import { StudioItemModal } from './modules/favorites/StudioItemModal';
import { NotificationsView } from './modules/notifications/NotificationsView';
import { SettingsView } from './modules/settings/SettingsView';
import type { ActiveRoute, StudioItem } from './types/studio';

function StudioShell() {
  const { user, authReady } = useAuth();
  const { toasts, dismissToast, createItem, updateItem } = useStudio();

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [showAuth, setShowAuth] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StudioItem | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090A12] text-[#F2F1FA] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display font-bold text-lg tracking-[0.06em] text-[#F2F1FA]">
            AI CREATOR STUDIO
          </p>
          <p className="text-xs tracking-[0.14em] uppercase text-[#85869D] mt-1">
            Created by MR.DAY
          </p>
          <div className="w-36 h-1 bg-white/[0.06] rounded-full overflow-hidden mx-auto mt-6">
            <div className="w-1/2 h-full bg-[#9370FF] rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    if (showAuth) {
      return <AuthView onBack={() => setShowAuth(false)} />;
    }
    return <LandingView onEnterStudio={() => setShowAuth(true)} />;
  }

  const openNewModal = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEditModal = (item: StudioItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const renderContent = () => {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigate={setActiveRoute}
            onOpenNewItem={openNewModal}
          />
        );
      case 'prompt-finder':
        return <PromptFinderView />;
      case 'prompt-enhancer':
        return <PromptEnhancerView />;
      case 'narration':
        return <NarrationStudioView />;
      case 'voice-studio':
        return <VoiceStudioView />;
      case 'keywords':
        return <KeywordResearchView />;
      case 'roasting':
        return <RoastingStudioView />;
      case 'library':
        return (
          <LibraryView
            onOpenNewItem={openNewModal}
            onEditItem={openEditModal}
          />
        );
      case 'notifications':
        return <NotificationsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return (
          <DashboardView
            onNavigate={setActiveRoute}
            onOpenNewItem={openNewModal}
          />
        );
    }
  };

  return (
    <>
      <AppLayout
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        onOpenNewItem={openNewModal}
      >
        {renderContent()}
      </AppLayout>

      <StudioItemModal
        open={modalOpen}
        editingItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onCreate={async (input) => {
          await createItem(input);
        }}
        onUpdate={async (id, input) => {
          await updateItem(id, input);
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StudioProvider>
          <StudioShell />
        </StudioProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
