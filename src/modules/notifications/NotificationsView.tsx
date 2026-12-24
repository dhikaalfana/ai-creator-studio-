import { CheckCheck, Trash2, Check, Bell } from 'lucide-react';
import { useStudio } from '../../contexts/StudioContext';
import { formatRelativeTime } from '../../types/studio';

export function NotificationsView() {
  const {
    notifications,
    loadingData,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useStudio();

  const typeLabel = {
    info: 'Informasi',
    success: 'Berhasil',
    warning: 'Peringatan',
    error: 'Kesalahan',
  };

  const typeColor = {
    info: 'text-[#9370FF]',
    success: 'text-emerald-400',
    warning: 'text-amber-400',
    error: 'text-rose-400',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F1FA]">
            Pusat Notifikasi
          </h1>
          <p className="text-sm text-[#85869D] mt-1">
            Status generasi AI, kuota, sinkronisasi, dan aktivitas sistem akun Anda.
          </p>
        </div>

        {unreadNotificationsCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171A2B] hover:bg-[#1E2238] border border-white/10 text-xs font-medium text-[#F2F1FA] cursor-pointer whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            Tandai Semua Dibaca ({unreadNotificationsCount})
          </button>
        )}
      </div>

      {loadingData ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="studio-surface rounded-2xl h-24 animate-pulse" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="studio-surface rounded-2xl py-16 px-6 text-center">
          <Bell className="w-8 h-8 text-[#62647A] mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#F2F1FA]">
            Belum ada notifikasi
          </h3>
          <p className="text-xs text-[#85869D] mt-1.5">
            Pemberitahuan penting seperti hasil generasi dan batas kuota akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="studio-surface rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-5 flex items-start justify-between gap-4 transition-colors ${
                notif.read ? 'opacity-70' : 'bg-[#9370FF]/[0.03]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#85869D] mb-1">
                  <span className={typeColor[notif.type]}>{typeLabel[notif.type]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatRelativeTime(notif.createdAt ? notif.createdAt.toDate() : null)}
                  </span>
                  {!notif.read && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D77CFF]">Belum dibaca</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#F2F1FA]">{notif.title}</p>
                <p className="text-sm text-[#C8C7DA] mt-1 leading-relaxed">{notif.message}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void markNotificationRead(notif.id, !notif.read)}
                  className="p-2 rounded-lg text-[#85869D] hover:text-[#F2F1FA] hover:bg-white/[0.05] cursor-pointer"
                  aria-label={notif.read ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
                  title={notif.read ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteNotification(notif.id)}
                  className="p-2 rounded-lg text-[#85869D] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  aria-label="Hapus notifikasi"
                  title="Hapus"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
