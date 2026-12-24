import { ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StudioImage } from '../../components/StudioImage';

const AUTH_BACKDROP = '/src/assets/images/auth_panel_backdrop_1798089667510.jpg';

interface AuthViewProps {
  onBack?: () => void;
}

export function AuthView({ onBack }: AuthViewProps) {
  const { signIn, authLoading, authError, clearAuthError } = useAuth();

  return (
    <div className="min-h-screen bg-[#090A12] text-[#F2F1FA] grid lg:grid-cols-12">
      {/* Editorial Atmospheric Column */}
      <div className="relative hidden lg:block lg:col-span-6 overflow-hidden border-r border-white/[0.06]">
        <StudioImage
          src={AUTH_BACKDROP}
          alt="Studio arsitektur gelap dengan pencahayaan lembut"
          fallbackTitle="AI CREATOR STUDIO"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#090A12] via-[#090A12]/45 to-[#090A12]/20"
          aria-hidden="true"
        />
        <div className="relative h-full flex flex-col justify-between p-12">
          <div>
            <p className="font-display font-bold text-lg tracking-[0.05em] text-[#F2F1FA]">
              AI CREATOR STUDIO
            </p>
            <p className="text-xs tracking-[0.14em] uppercase text-[#85869D] mt-1">
              Created by MR.DAY
            </p>
          </div>

          <div className="max-w-lg">
            <h2 className="font-display text-3xl xl:text-4xl font-semibold leading-tight text-[#F2F1FA]">
              Semua alat kreatif AI Anda dalam satu ruang produksi.
            </h2>
            <p className="text-sm text-[#C8C7DA] mt-4 leading-relaxed">
              Kelola ide, referensi prompt, narasi, favorit, riwayat proyek, dan koneksi AI secara
              terpusat serta tersinkronisasi di setiap perangkat.
            </p>
            <div className="mt-8 flex items-center gap-3 text-xs text-[#85869D]">
              <span>Prompt & Narasi</span>
              <span aria-hidden="true">·</span>
              <span>Suara & Dialog</span>
              <span aria-hidden="true">·</span>
              <span>Proyek Animasi</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sign-In Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-10">
            <p className="font-display font-bold text-xl tracking-[0.04em] text-[#F2F1FA]">
              AI CREATOR STUDIO
            </p>
            <p className="text-xs tracking-[0.14em] uppercase text-[#85869D] mt-1">
              Created by MR.DAY
            </p>
          </div>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-8 inline-flex items-center gap-2 text-xs text-[#85869D] hover:text-[#F2F1FA] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke beranda</span>
            </button>
          )}

          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F2F1FA]">
            Masuk ke Studio
          </h1>
          <p className="text-sm text-[#85869D] mt-3 leading-relaxed">
            Gunakan akun Google Anda untuk mengakses dashboard, menyimpan karya favorit, dan
            menyinkronkan riwayat produksi secara aman.
          </p>

          {authError && (
            <div
              className="mt-6 flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-200"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="flex-1 min-w-0">
                <p>{authError}</p>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="text-xs text-rose-300 underline mt-1.5 cursor-pointer"
                >
                  Tutup pesan
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signIn()}
            disabled={authLoading}
            className="mt-8 w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            <span>{authLoading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
            {!authLoading && <ArrowRight className="w-4 h-4" />}
          </button>

          <div className="mt-10 pt-8 border-t border-white/[0.06] space-y-3 text-xs text-[#85869D] leading-relaxed">
            <p>
              Seluruh komunikasi AI melewati backend terproteksi, sehingga data kreatif dan riwayat
              akun Anda tetap terisolasi hanya untuk Anda.
            </p>
            <p className="text-[#62647A]">
              Visi: All your AI creative tools in one studio.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
