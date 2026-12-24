import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch,
  serverTimestamp,
  limit,
  query,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, signInWithGoogle, logOut } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { STUDIO_LIMITS, sanitizeText, type UserProfile } from '../types/studio';

interface UpdateProfileInput {
  displayName: string;
  bio: string;
  preferredStyle: string;
  preferredTone: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authLoading: boolean;
  profileReady: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<void>;
  syncCounters: (counters: Partial<Pick<UserProfile, 'totalPrompts' | 'totalNarrations' | 'totalAudios' | 'totalProjects' | 'totalFavorites' | 'totalTokensUsed'>>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  deleteAccountData: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureUserProfile = useCallback(async (firebaseUser: User): Promise<UserProfile> => {
    const userPath = `users/${firebaseUser.uid}`;
    const userRef = doc(db, 'users', firebaseUser.uid);

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existingData = snap.data() as UserProfile;
        // Touch lastSyncAt lightly so multi-device sync status stays fresh
        try {
          await updateDoc(userRef, {
            updatedAt: serverTimestamp(),
            lastSyncAt: serverTimestamp(),
          });
        } catch (updateErr) {
          console.warn('Sync heartbeat skipped:', updateErr);
        }
        return {
          ...existingData,
          uid: firebaseUser.uid,
        };
      }

      const initialProfile = {
        uid: firebaseUser.uid,
        displayName: sanitizeText(firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Kreator', STUDIO_LIMITS.DISPLAY_NAME_MAX),
        email: sanitizeText(firebaseUser.email || '', STUDIO_LIMITS.EMAIL_MAX),
        photoURL: sanitizeText(firebaseUser.photoURL || '', STUDIO_LIMITS.PHOTO_URL_MAX),
        bio: '',
        preferredStyle: 'Realistic Cinematic',
        preferredTone: 'Santai & Natural',
        totalPrompts: 0,
        totalNarrations: 0,
        totalAudios: 0,
        totalProjects: 0,
        totalFavorites: 0,
        totalTokensUsed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastSyncAt: serverTimestamp(),
      };

      await setDoc(userRef, initialProfile);
      const createdSnap = await getDoc(userRef);
      if (createdSnap.exists()) {
        return createdSnap.data() as UserProfile;
      }

      return {
        ...initialProfile,
        createdAt: null as unknown as Timestamp,
        updatedAt: null as unknown as Timestamp,
        lastSyncAt: null as unknown as Timestamp,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        setProfileReady(false);
        return;
      }

      try {
        const loaded = await ensureUserProfile(firebaseUser);
        setProfile(loaded);
        setProfileReady(true);
      } catch (err) {
        console.error('Failed to initialize user profile:', err);
        setAuthError('Gagal memuat profil akun dari database. Silakan coba masuk kembali.');
        setProfileReady(false);
      }
    });

    return () => unsub();
  }, [ensureUserProfile]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Jendela login diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else {
        setAuthError('Gagal masuk dengan akun Google. Silakan coba beberapa saat lagi.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await logOut();
    setProfile(null);
    setProfileReady(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const userPath = `users/${user.uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  }, [user]);

  const updateProfile = useCallback(
    async (input: UpdateProfileInput) => {
      if (!user) throw new Error('Pengguna belum login.');
      const userPath = `users/${user.uid}`;
      const cleanName = sanitizeText(input.displayName, STUDIO_LIMITS.DISPLAY_NAME_MAX);
      if (!cleanName) {
        throw new Error('Nama tampilan tidak boleh kosong.');
      }
      const cleanBio = sanitizeText(input.bio, STUDIO_LIMITS.BIO_MAX);
      const cleanStyle = sanitizeText(input.preferredStyle || 'Realistic Cinematic', STUDIO_LIMITS.STYLE_MAX);
      const cleanTone = sanitizeText(input.preferredTone || 'Santai & Natural', STUDIO_LIMITS.TONE_MAX);

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanName,
          bio: cleanBio,
          preferredStyle: cleanStyle,
          preferredTone: cleanTone,
          updatedAt: serverTimestamp(),
          lastSyncAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: cleanName,
                bio: cleanBio,
                preferredStyle: cleanStyle,
                preferredTone: cleanTone,
              }
            : prev,
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [user],
  );

  const syncCounters = useCallback(
    async (
      counters: Partial<
        Pick<
          UserProfile,
          | 'totalPrompts'
          | 'totalNarrations'
          | 'totalAudios'
          | 'totalProjects'
          | 'totalFavorites'
          | 'totalTokensUsed'
        >
      >,
    ) => {
      if (!user || !profileReady) return;
      const userPath = `users/${user.uid}`;
      const sanitized: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
        lastSyncAt: serverTimestamp(),
      };

      const clampInt = (n: number | undefined, max: number) =>
        Math.max(0, Math.min(max, Math.round(Number(n) || 0)));

      if (counters.totalPrompts !== undefined) sanitized.totalPrompts = clampInt(counters.totalPrompts, 1000000);
      if (counters.totalNarrations !== undefined) sanitized.totalNarrations = clampInt(counters.totalNarrations, 1000000);
      if (counters.totalAudios !== undefined) sanitized.totalAudios = clampInt(counters.totalAudios, 1000000);
      if (counters.totalProjects !== undefined) sanitized.totalProjects = clampInt(counters.totalProjects, 1000000);
      if (counters.totalFavorites !== undefined) sanitized.totalFavorites = clampInt(counters.totalFavorites, 1000000);
      if (counters.totalTokensUsed !== undefined) sanitized.totalTokensUsed = clampInt(counters.totalTokensUsed, 100000000);

      try {
        await updateDoc(doc(db, 'users', user.uid), sanitized);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(counters.totalPrompts !== undefined ? { totalPrompts: sanitized.totalPrompts as number } : {}),
                ...(counters.totalNarrations !== undefined ? { totalNarrations: sanitized.totalNarrations as number } : {}),
                ...(counters.totalAudios !== undefined ? { totalAudios: sanitized.totalAudios as number } : {}),
                ...(counters.totalProjects !== undefined ? { totalProjects: sanitized.totalProjects as number } : {}),
                ...(counters.totalFavorites !== undefined ? { totalFavorites: sanitized.totalFavorites as number } : {}),
                ...(counters.totalTokensUsed !== undefined ? { totalTokensUsed: sanitized.totalTokensUsed as number } : {}),
              }
            : prev,
        );
      } catch (error) {
        console.warn('Failed to sync counters:', error);
      }
    },
    [user, profileReady],
  );

  const deleteAccountData = useCallback(async () => {
    if (!user) throw new Error('Pengguna belum login.');
    const uid = user.uid;
    const subcollections = ['studioItems', 'activities', 'notifications'] as const;

    try {
      for (const sub of subcollections) {
        const subRef = collection(db, 'users', uid, sub);
        const snap = await getDocs(query(subRef, limit(100)));
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(doc(db, 'users', uid));
      await logOut();
      setProfile(null);
      setProfileReady(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  }, [user]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authLoading,
        profileReady,
        authError,
        signIn,
        signOutUser,
        updateProfile,
        syncCounters,
        refreshProfile,
        deleteAccountData,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
