import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { fetchServerHealth } from '../lib/api';
import { useAuth } from './AuthContext';
import {
  STUDIO_LIMITS,
  sanitizeText,
  parseTags,
  type StudioItem,
  type ActivityLog,
  type StudioNotification,
  type StudioCategory,
  type ActivityStatus,
  type NotificationType,
  type ServerHealthStatus,
  type ToastMessage,
} from '../types/studio';

export interface CreateStudioItemInput {
  title: string;
  content: string;
  category: StudioCategory;
  folder?: string;
  tags?: string[] | string;
  isFavorite?: boolean;
  sourceModule?: string;
  modelUsed?: string;
  notes?: string;
}

export interface UpdateStudioItemInput {
  title?: string;
  content?: string;
  folder?: string;
  tags?: string[] | string;
  notes?: string;
  isFavorite?: boolean;
}

interface StudioContextValue {
  items: StudioItem[];
  activities: ActivityLog[];
  notifications: StudioNotification[];
  loadingData: boolean;
  dataError: string | null;
  serverHealth: ServerHealthStatus | null;
  healthLoading: boolean;
  lastSyncedAt: Date | null;
  toasts: ToastMessage[];
  unreadNotificationsCount: number;
  computedStats: {
    totalActivities: number;
    totalPrompts: number;
    totalNarrations: number;
    totalAudios: number;
    totalProjects: number;
    totalFavorites: number;
    totalTokensUsed: number;
  };
  pushToast: (title: string, description?: string, type?: NotificationType) => void;
  dismissToast: (id: string) => void;
  refreshHealth: () => Promise<void>;
  createItem: (input: CreateStudioItemInput) => Promise<string | null>;
  updateItem: (itemId: string, input: UpdateStudioItemInput) => Promise<void>;
  toggleFavorite: (item: StudioItem) => Promise<void>;
  duplicateItem: (item: StudioItem) => Promise<void>;
  deleteItem: (item: StudioItem) => Promise<void>;
  logActivity: (input: {
    action: string;
    module: string;
    summary: string;
    tokensUsed?: number;
    status?: ActivityStatus;
  }) => Promise<void>;
  pushNotification: (input: {
    title: string;
    message: string;
    type?: NotificationType;
  }) => Promise<void>;
  markNotificationRead: (id: string, read: boolean) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, profileReady, syncCounters } = useAuth();

  const [items, setItems] = useState<StudioItem[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [notifications, setNotifications] = useState<StudioNotification[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, type: NotificationType = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const status = await fetchServerHealth();
      setServerHealth(status);
    } catch {
      setServerHealth({
        status: 'error',
        service: 'AI CREATOR STUDIO by MR.DAY',
        phase: 1,
        timestamp: new Date().toISOString(),
        aiConfigured: false,
        defaultModel: 'gemini-helium',
        uptimeSeconds: 0,
        latencyMs: 0,
      });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // Check server health once on load
  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const uid = user?.uid;

  // Live synced Firestore subscriptions (gated on authReady + profileReady, strictly bounded)
  useEffect(() => {
    if (!authReady || !uid || !profileReady) {
      setItems([]);
      setActivities([]);
      setNotifications([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setDataError(null);

    const itemsPath = `users/${uid}/studioItems`;
    const activitiesPath = `users/${uid}/activities`;
    const notificationsPath = `users/${uid}/notifications`;

    let loadedFlags = { items: false, activities: false, notifications: false };
    const markLoaded = (key: keyof typeof loadedFlags) => {
      loadedFlags = { ...loadedFlags, [key]: true };
      if (loadedFlags.items && loadedFlags.activities && loadedFlags.notifications) {
        setLoadingData(false);
        setLastSyncedAt(new Date());
      }
    };

    const itemsQuery = query(
      collection(db, itemsPath),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100),
    );

    const activitiesQuery = query(
      collection(db, activitiesPath),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );

    const notificationsQuery = query(
      collection(db, notificationsPath),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40),
    );

    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        setItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudioItem, 'id'>),
          })),
        );
        setLastSyncedAt(new Date());
        markLoaded('items');
      },
      (error) => {
        setDataError('Gagal menyinkronkan koleksi konten.');
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      },
    );

    const unsubActivities = onSnapshot(
      activitiesQuery,
      (snap) => {
        setActivities(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ActivityLog, 'id'>),
          })),
        );
        setLastSyncedAt(new Date());
        markLoaded('activities');
      },
      (error) => {
        setDataError('Gagal menyinkronkan riwayat aktivitas.');
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, activitiesPath);
      },
    );

    const unsubNotifications = onSnapshot(
      notificationsQuery,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudioNotification, 'id'>),
          })),
        );
        setLastSyncedAt(new Date());
        markLoaded('notifications');
      },
      (error) => {
        setDataError('Gagal menyinkronkan notifikasi.');
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, notificationsPath);
      },
    );

    return () => {
      unsubItems();
      unsubActivities();
      unsubNotifications();
    };
  }, [authReady, uid, profileReady]);

  const computedStats = useMemo(() => {
    const totalPrompts = items.filter((i) => i.category === 'prompt').length;
    const totalNarrations = items.filter((i) => i.category === 'narration').length;
    const totalAudios = items.filter((i) => i.category === 'audio').length;
    const totalProjects = items.filter((i) => i.category === 'animation' || i.category === 'storyboard').length;
    const totalFavorites = items.filter((i) => i.isFavorite).length;
    const activityTokens = activities.reduce((sum, a) => sum + (Number(a.tokensUsed) || 0), 0);
    const totalTokensUsed = Math.max(profile?.totalTokensUsed || 0, activityTokens);

    return {
      totalActivities: activities.length,
      totalPrompts,
      totalNarrations,
      totalAudios,
      totalProjects,
      totalFavorites,
      totalTokensUsed,
    };
  }, [items, activities, profile?.totalTokensUsed]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const logActivity = useCallback(
    async (input: {
      action: string;
      module: string;
      summary: string;
      tokensUsed?: number;
      status?: ActivityStatus;
    }) => {
      if (!uid) return;
      const path = `users/${uid}/activities`;
      try {
        await addDoc(collection(db, path), {
          ownerId: uid,
          action: sanitizeText(input.action, STUDIO_LIMITS.ACTION_MAX) || 'Aktivitas',
          module: sanitizeText(input.module, STUDIO_LIMITS.MODULE_MAX) || 'Dashboard',
          summary: sanitizeText(input.summary, STUDIO_LIMITS.SUMMARY_MAX) || 'Perubahan studio',
          tokensUsed: Math.max(0, Math.min(1000000, Math.round(input.tokensUsed || 0))),
          status: input.status || 'success',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const pushNotification = useCallback(
    async (input: { title: string; message: string; type?: NotificationType }) => {
      if (!uid) return;
      const path = `users/${uid}/notifications`;
      try {
        await addDoc(collection(db, path), {
          ownerId: uid,
          title: sanitizeText(input.title, STUDIO_LIMITS.NOTIFICATION_TITLE_MAX) || 'Informasi',
          message: sanitizeText(input.message, STUDIO_LIMITS.NOTIFICATION_MESSAGE_MAX) || '-',
          type: input.type || 'info',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const createItem = useCallback(
    async (input: CreateStudioItemInput): Promise<string | null> => {
      if (!uid) return null;
      const title = sanitizeText(input.title, STUDIO_LIMITS.TITLE_MAX);
      const content = sanitizeText(input.content, STUDIO_LIMITS.CONTENT_MAX);
      if (!title || !content) {
        throw new Error('Judul dan isi konten wajib diisi.');
      }

      const tags =
        typeof input.tags === 'string'
          ? parseTags(input.tags)
          : (input.tags || [])
              .map((t) => sanitizeText(t, STUDIO_LIMITS.TAG_LENGTH_MAX))
              .filter(Boolean)
              .slice(0, STUDIO_LIMITS.TAGS_MAX_COUNT);

      const path = `users/${uid}/studioItems`;
      try {
        const ref = await addDoc(collection(db, path), {
          ownerId: uid,
          title,
          content,
          category: input.category,
          folder: sanitizeText(input.folder || 'Umum', STUDIO_LIMITS.FOLDER_MAX) || 'Umum',
          tags,
          isFavorite: Boolean(input.isFavorite),
          sourceModule: sanitizeText(input.sourceModule || 'Studio Workspace', STUDIO_LIMITS.MODULE_MAX),
          modelUsed: sanitizeText(input.modelUsed || 'Manual', STUDIO_LIMITS.MODEL_MAX),
          notes: sanitizeText(input.notes || '', STUDIO_LIMITS.NOTES_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await logActivity({
          action: 'Simpan Konten',
          module: input.sourceModule || 'Studio Workspace',
          summary: `Menyimpan "${title}" ke kategori ${input.category}`,
          status: 'success',
        });

        await syncCounters({
          totalPrompts: computedStats.totalPrompts + (input.category === 'prompt' ? 1 : 0),
          totalNarrations: computedStats.totalNarrations + (input.category === 'narration' ? 1 : 0),
          totalAudios: computedStats.totalAudios + (input.category === 'audio' ? 1 : 0),
          totalProjects:
            computedStats.totalProjects +
            (input.category === 'animation' || input.category === 'storyboard' ? 1 : 0),
          totalFavorites: computedStats.totalFavorites + (input.isFavorite ? 1 : 0),
        });

        pushToast('Berhasil disimpan', `"${title}" ditambahkan ke riwayat.`, 'success');
        return ref.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, logActivity, syncCounters, computedStats, pushToast],
  );

  const updateItem = useCallback(
    async (itemId: string, input: UpdateStudioItemInput) => {
      if (!uid) return;
      const path = `users/${uid}/studioItems/${itemId}`;
      const patch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };

      if (input.title !== undefined) {
        const cleanTitle = sanitizeText(input.title, STUDIO_LIMITS.TITLE_MAX);
        if (!cleanTitle) throw new Error('Judul tidak boleh kosong.');
        patch.title = cleanTitle;
      }
      if (input.content !== undefined) {
        const cleanContent = sanitizeText(input.content, STUDIO_LIMITS.CONTENT_MAX);
        if (!cleanContent) throw new Error('Isi konten tidak boleh kosong.');
        patch.content = cleanContent;
      }
      if (input.folder !== undefined) {
        patch.folder = sanitizeText(input.folder || 'Umum', STUDIO_LIMITS.FOLDER_MAX) || 'Umum';
      }
      if (input.notes !== undefined) {
        patch.notes = sanitizeText(input.notes, STUDIO_LIMITS.NOTES_MAX);
      }
      if (input.tags !== undefined) {
        patch.tags =
          typeof input.tags === 'string'
            ? parseTags(input.tags)
            : input.tags
                .map((t) => sanitizeText(t, STUDIO_LIMITS.TAG_LENGTH_MAX))
                .filter(Boolean)
                .slice(0, STUDIO_LIMITS.TAGS_MAX_COUNT);
      }
      if (input.isFavorite !== undefined) {
        patch.isFavorite = Boolean(input.isFavorite);
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'studioItems', itemId), patch);
        pushToast('Perubahan disimpan', 'Item berhasil diperbarui.', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, pushToast],
  );

  const toggleFavorite = useCallback(
    async (item: StudioItem) => {
      if (!uid) return;
      const next = !item.isFavorite;
      const path = `users/${uid}/studioItems/${item.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'studioItems', item.id), {
          isFavorite: next,
          updatedAt: serverTimestamp(),
        });
        await syncCounters({
          totalFavorites: Math.max(0, computedStats.totalFavorites + (next ? 1 : -1)),
        });
        pushToast(
          next ? 'Ditambahkan ke Favorit' : 'Dihapus dari Favorit',
          item.title,
          'info',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, syncCounters, computedStats.totalFavorites, pushToast],
  );

  const duplicateItem = useCallback(
    async (item: StudioItem) => {
      if (!uid) return;
      await createItem({
        title: sanitizeText(`${item.title} (Salinan)`, STUDIO_LIMITS.TITLE_MAX),
        content: item.content,
        category: item.category,
        folder: item.folder,
        tags: item.tags,
        isFavorite: item.isFavorite,
        sourceModule: item.sourceModule,
        modelUsed: item.modelUsed,
        notes: item.notes,
      });
    },
    [uid, createItem],
  );

  const deleteItem = useCallback(
    async (item: StudioItem) => {
      if (!uid) return;
      const path = `users/${uid}/studioItems/${item.id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'studioItems', item.id));
        await logActivity({
          action: 'Hapus Konten',
          module: item.sourceModule || 'Riwayat',
          summary: `Menghapus "${item.title}"`,
          status: 'warning',
        });
        pushToast('Konten dihapus', `"${item.title}" telah dihapus dari studio.`, 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid, logActivity, pushToast],
  );

  const markNotificationRead = useCallback(
    async (id: string, read: boolean) => {
      if (!uid) return;
      const path = `users/${uid}/notifications/${id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'notifications', id), { read });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!uid) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'users', uid, 'notifications', n.id), { read: true });
      });
      await batch.commit();
      pushToast('Semua notifikasi dibaca', undefined, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
    }
  }, [uid, notifications, pushToast]);

  const deleteNotification = useCallback(
    async (id: string) => {
      if (!uid) return;
      const path = `users/${uid}/notifications/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'notifications', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid],
  );

  return (
    <StudioContext.Provider
      value={{
        items,
        activities,
        notifications,
        loadingData,
        dataError,
        serverHealth,
        healthLoading,
        lastSyncedAt,
        toasts,
        unreadNotificationsCount,
        computedStats,
        pushToast,
        dismissToast,
        refreshHealth,
        createItem,
        updateItem,
        toggleFavorite,
        duplicateItem,
        deleteItem,
        logActivity,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio harus digunakan di dalam StudioProvider.');
  }
  return ctx;
}
