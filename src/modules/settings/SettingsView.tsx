import { useEffect, useState } from 'react';
import { Save, Download, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  VISUAL_STYLES,
  NARRATION_TONES,
  STUDIO_LIMITS,
  formatRelativeTime,
} from '../../types/studio';

export function SettingsView() {
  const { user, profile, updateProfile, deleteAccountData } = useAuth();
  const { items, activities, lastSyncedAt, serverHealth, pushToast } = useStudio();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [preferredStyle, setPreferredStyle] = useState(
    profile?.preferredStyle || 'Realistic Cinematic',
  );
  const [preferredTone, setPreferredTone] = useState(profile?.preferredTone || 'Santai & Natural');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setPreferredStyle(profile.preferredStyle || 'Realistic Cinematic');
    setPreferredTone(profile.preferredTone || 'Santai & Natural');
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateProfile({ displayName, bio, preferredStyle, preferredTone });
      pushToast('Profil diperbarui', 'Preferensi akun Anda telah tersinkronisasi.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleBackupDownload = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      service: 'AI CREATOR STUDIO by MR.DAY',
      profile: {
        displayName: profile?.displayName,
        email: profile?.email,
        bio: profile?.bio,
        preferredStyle: profile?.preferredStyle,
        preferredTone: profile?.preferredTone,
      },
      items: items.map((i) => ({
        title: i.title,
        category: i.category,
        folder: i.folder,
        tags: i.tags,
        isFavorite: i.isFavorite,
        content: i.content,
        notes: i.notes,
        sourceModule: i.sourceModule,
        modelUsed: i.modelUsed,
      })),
      recentActivities: activities.slice(0, 50).map((a) => ({
        action: a.action,
        module: a.module,
        summary: a.summary,
        tokensUsed: a.tokensUsed,
        status: a.status,
      })),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-creator-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Cadangan diunduh', 'File JSON cadangan tersimpan di perangkat Anda.', 'success');
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteAccountData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data akun.');
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
          Akun & Pengaturan
        </h1>
        <p className="text-sm text-[#85869D] mt-1">
          Kelola profil kreatif, preferensi gaya default, cadangan data, dan privasi akun.
        </p>
      </div>

      {/* Profile Form */}
      <form onSubmit={(e) => void handleSave(e)} className="studio-surface rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F2F1FA]">Profil Kreator</h2>
          <p className="text-xs text-[#85869D] mt-0.5">
            Email terverifikasi: {user?.email || profile?.email}
          </p>
        </div>

        <div>
          <label htmlFor="profile-name" className="block text-xs text-[#85869D] mb-1.5">
            Nama Tampilan
          </label>
          <input
            id="profile-name"
            type="text"
            required
            maxLength={STUDIO_LIMITS.DISPLAY_NAME_MAX}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full h-10 px-3.5 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="profile-bio" className="block text-xs text-[#85869D] mb-1.5">
            Bio Singkat
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            maxLength={STUDIO_LIMITS.BIO_MAX}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Ceritakan fokus konten Anda (mis. Shorts misteri, animasi 3D, edukasi)..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] placeholder:text-[#62647A] focus:border-[#9370FF] focus:outline-none resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-style" className="block text-xs text-[#85869D] mb-1.5">
              Gaya Visual Default
            </label>
            <select
              id="profile-style"
              value={preferredStyle}
              onChange={(e) => setPreferredStyle(e.target.value)}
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
            <label htmlFor="profile-tone" className="block text-xs text-[#85869D] mb-1.5">
              Gaya Bahasa Narasi Default
            </label>
            <select
              id="profile-tone"
              value={preferredTone}
              onChange={(e) => setPreferredTone(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#090A12] border border-white/10 text-sm text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none"
            >
              {NARRATION_TONES.map((t) => (
                <option key={t} value={t} className="bg-[#121421]">
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>
      </form>

      {/* Sync & Backup */}
      <section className="studio-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F2F1FA]">
              Sinkronisasi & Cadangan Data
            </h2>
            <p className="text-xs text-[#85869D] mt-1">
              Terakhir sinkron: {formatRelativeTime(lastSyncedAt)} · Model server:{' '}
              <span className="font-mono">{serverHealth?.defaultModel || 'gemini-3.5-flash-lite'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh Backup JSON
          </button>
        </div>
        <p className="text-xs text-[#62647A] leading-relaxed">
          Koneksi AI dikelola sepenuhnya di sisi server sehingga kunci layanan tidak pernah dikirim
          ke perangkat pengguna.
        </p>
      </section>

      {/* Danger Zone */}
      <section className="studio-surface rounded-2xl p-6 border-rose-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F2F1FA]">
              Hapus Data Akun
            </h2>
            <p className="text-xs text-[#85869D] mt-1">
              Menghapus profil, seluruh karya favorit, riwayat konten, dan notifikasi Anda secara permanen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/30 text-xs font-medium text-rose-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            Hapus Semua Data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Hapus seluruh data akun?"
        description="Tindakan ini tidak dapat dibatalkan. Semua item tersimpan, riwayat aktivitas, notifikasi, dan profil studio Anda akan dihapus permanen lalu Anda akan dikeluarkan."
        confirmLabel="Ya, Hapus Permanen"
        destructive
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDeleteAccount()}
      />
    </div>
  );
}
