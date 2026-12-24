import { ArrowRight, ArrowUpRight, Mic, ImagePlus, PenTool, Search, Flame, Bookmark, ShieldCheck } from 'lucide-react';
import { StudioImage } from '../../components/StudioImage';

const HERO_IMAGE = '/src/assets/images/studio_hero_backdrop_1798089667441.jpg';
const HUB_IMAGE = '/src/assets/images/creator_hub_visual_1798089667565.jpg';

interface LandingViewProps {
  onEnterStudio: () => void;
}

const FREE_MODEL_ROWS = [
  { name: 'Gemini Helium', role: 'Teks & Multimodal', note: 'Seimbang untuk prompt, narasi, dan analisis video' },
  { name: 'Gemini Hydrogen', role: 'Teks & Analisis', note: 'Narasi mendalam dan evaluasi retensi lebih tajam' },
  { name: 'Gemini Flash Lite', role: 'Teks Cepat', note: 'Respons instan dan hemat kuota harian' },
  { name: 'Gemini 3.8 Flash TTS', role: 'Voice & Podcast', note: 'Suara Bahasa Indonesia natural & dialog 2 karakter' },
  { name: 'Gemini 3.8 Flash Lite TTS', role: 'Audio Multi-Suara', note: 'Render cepat untuk voice over & 3–4 pembicara' },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Unggah referensi atau tulis ide',
    desc: 'Mulai dari kalimat singkat, gambar JPG/PNG/WEBP, atau potongan video MP4/MOV langsung dari perangkat Anda.',
  },
  {
    num: '02',
    title: 'Olah dengan alat AI sesuai kebutuhan',
    desc: 'Hasilkan prompt visual, naskah natural, kritik konten, suara podcast WAV + SRT, atau daftar keyword berbasis pencarian web.',
  },
  {
    num: '03',
    title: 'Unduh atau simpan ke akun cloud',
    desc: 'Salin teks, unduh audio & subtitle, atau simpan rapi ke folder favorit agar bisa dibuka lagi dari perangkat mana pun.',
  },
];

export function LandingView({ onEnterStudio }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#090A12] text-[#F2F1FA] selection:bg-[#9370FF]/35">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#090A12]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-[1200px] h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="font-display font-bold text-base tracking-[0.04em] text-[#F2F1FA] whitespace-nowrap shrink-0"
          >
            AI CREATOR STUDIO
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#A6A7BD]" aria-label="Navigasi beranda">
            <a href="#fitur" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap shrink-0">
              Fitur
            </a>
            <a href="#alur-kerja" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap shrink-0">
              Alur Kerja
            </a>
            <a href="#model-gratis" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap shrink-0">
              Model Gratis
            </a>
            <a href="#keamanan" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap shrink-0">
              Keamanan
            </a>
          </nav>

          <button
            type="button"
            onClick={onEnterStudio}
            className="px-4 py-2 rounded-lg bg-[#9370FF] hover:bg-[#825CEB] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Masuk Studio
          </button>
        </div>
      </header>

      <main id="beranda">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-16 sm:pb-24">
          <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121421] min-h-[420px] sm:min-h-[490px] flex items-end">
            <StudioImage
              src={HERO_IMAGE}
              alt="Ruang produksi kreatif digital AI Creator Studio"
              fallbackTitle="AI CREATOR STUDIO"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#090A12] via-[#090A12]/72 to-[#090A12]/28"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#090A12]/90 via-[#090A12]/55 to-transparent"
              aria-hidden="true"
            />

            <div className="relative z-10 w-full p-7 sm:p-12 lg:p-14 max-w-3xl">
              <p className="text-xs sm:text-sm text-[#C8C7DA] mb-4">
                Created by MR.DAY
                <span className="mx-2 text-[#62647A]" aria-hidden="true">·</span>
                Workspace Produksi Konten AI
              </p>

              <h1
                className="font-display font-semibold tracking-tight text-[#F2F1FA] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)' }}
              >
                Dari ide mentah sampai audio siap tayang dalam satu studio.
              </h1>

              <p className="text-sm sm:text-base text-[#C8C7DA] mt-5 max-w-[58ch] leading-relaxed">
                Ubah referensi gambar atau video menjadi prompt detail, tulis narasi natural, render suara podcast multi-karakter plus subtitle SRT, dan riset keyword langsung dari web tanpa berpindah aplikasi.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={onEnterStudio}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Mulai di Studio</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <a
                  href="#fitur"
                  className="inline-flex items-center gap-1.5 text-sm text-[#E5E4F0] hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap"
                >
                  <span>Lihat semua alat</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Bento */}
        <section id="fitur" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <p className="text-xs text-[#D77CFF] mb-2">Fitur Utama</p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#F2F1FA]">
              Enam alat produksi untuk kreator, animator, dan podcaster.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Marquee Capability — Voice & Podcast */}
            <article className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121421] min-h-[340px] flex items-end">
              <StudioImage
                src={HUB_IMAGE}
                alt="Antarmuka studio produksi suara dan konten kreatif"
                fallbackTitle="Voice & Podcast Studio"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#090A12] via-[#090A12]/78 to-[#090A12]/25"
                aria-hidden="true"
              />
              <div className="relative z-10 p-7 sm:p-9 max-w-xl">
                <div className="flex items-center gap-2 text-xs text-[#C8C7DA] mb-3">
                  <Mic className="w-4 h-4 text-[#9370FF]" />
                  <span>01. Voice & Podcast</span>
                  <span aria-hidden="true">·</span>
                  <span>WAV & SRT</span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F2F1FA]">
                  Voice over natural dan obrolan podcast multi-karakter.
                </h3>
                <p className="text-sm text-[#C8C7DA] mt-3 leading-relaxed">
                  Pilih dari 5 suara karakter dengan intonasi Bahasa Indonesia yang santai seperti mengobrol dengan rekan sendiri. Gabungkan 2 hingga 4 karakter menjadi satu file audio podcast sekaligus ekspor subtitle SRT otomatis — bisa dimulai dari video yang Anda unggah.
                </p>
              </div>
            </article>

            {/* Stacked Right Column */}
            <div className="lg:col-span-5 grid grid-cols-1 gap-5">
              <article className="studio-surface rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#85869D] mb-3">
                    <ImagePlus className="w-4 h-4 text-[#D77CFF]" />
                    <span>02. Prompt Finder & Enhancer</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F1FA]">
                    Baca referensi visual jadi prompt siap pakai.
                  </h3>
                  <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                    Unggah gambar atau video untuk menganalisis gaya, pencahayaan, dan kamera. Dapatkan prompt utama, negative prompt, pembagian scene, plus 3 versi peningkatan.
                  </p>
                </div>
              </article>

              <article className="studio-surface rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#85869D] mb-3">
                    <PenTool className="w-4 h-4 text-emerald-400" />
                    <span>03. Narasi & Analisis Retensi</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F1FA]">
                    Naskah yang enak dibacakan, dinilai otomatis.
                  </h3>
                  <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                    Susun hook, konflik, hingga penutup dalam bahasa manusia yang mengalir. Setiap naskah langsung dievaluasi dalam 9 indikator retensi dan bisa direvisi tanpa menulis ulang.
                  </p>
                </div>
              </article>
            </div>

            {/* Bottom Asymmetric Row */}
            <article className="lg:col-span-5 studio-surface rounded-2xl p-6 sm:p-7">
              <div className="flex items-center gap-2 text-xs text-[#85869D] mb-3">
                <Search className="w-4 h-4 text-amber-400" />
                <span>04. Riset Keyword Web</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F1FA]">
                Keyword & hashtag dengan sumber web nyata.
              </h3>
              <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                Cukup ketik topik atau unggah cuplikan video. Sistem menelusuri tren web melalui Google Search grounding lengkap dengan tautan referensi asli yang bisa diklik.
              </p>
            </article>

            <article className="lg:col-span-4 studio-surface rounded-2xl p-6 sm:p-7">
              <div className="flex items-center gap-2 text-xs text-[#85869D] mb-3">
                <Flame className="w-4 h-4 text-rose-400" />
                <span>05. Roasting Studio</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F1FA]">
                Kritik tajam sebelum konten tayang.
              </h3>
              <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                Pilih mode Brutal atau Professional untuk menguji hook, alur cerita, dan ide konten lengkap dengan contoh perbaikan yang bisa langsung dipakai.
              </p>
            </article>

            <article className="lg:col-span-3 studio-surface rounded-2xl p-6 sm:p-7">
              <div className="flex items-center gap-2 text-xs text-[#85869D] mb-3">
                <Bookmark className="w-4 h-4 text-sky-400" />
                <span>06. Tersimpan</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F1FA]">
                Arsip rapi & ekspor cepat.
              </h3>
              <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                Kelompokkan prompt, narasi, audio, dan riset keyword dalam folder favorit. Ekspor ke TXT atau JSON kapan saja.
              </p>
            </article>
          </div>
        </section>

        {/* Workflow Section — Hairline Editorial Steps */}
        <section id="alur-kerja" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-10">
            <p className="text-xs text-[#9370FF] mb-2">Cara Kerja</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F2F1FA]">
              Tiga langkah sederhana dari konsep ke file siap pakai.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 pt-4">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="pt-6 border-t border-white/[0.1]">
                <span className="font-mono text-xs text-[#9370FF] tabular-nums">{step.num}.</span>
                <h3 className="font-display text-lg font-semibold text-[#F2F1FA] mt-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#A6A7BD] mt-2.5 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Free Models & Security Split */}
        <section id="model-gratis" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-20 border-t border-white/[0.06]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7">
              <p className="text-xs text-[#D77CFF] mb-2">Model AI Gratis</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F2F1FA]">
                Seluruh alat memakai model Gemini tier gratis.
              </h2>
              <p className="text-sm text-[#A6A7BD] mt-3 max-w-[60ch] leading-relaxed">
                Anda dapat mengganti model sesuai kecepatan atau kedalaman analisis yang dibutuhkan langsung di setiap halaman alat.
              </p>

              <div className="mt-7 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {FREE_MODEL_ROWS.map((model) => (
                  <div
                    key={model.name}
                    className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-6"
                  >
                    <div className="shrink-0">
                      <p className="text-sm font-medium text-[#F2F1FA]">{model.name}</p>
                      <p className="text-xs text-[#85869D] mt-0.5">{model.role}</p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#A6A7BD] sm:text-right">{model.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="keamanan" className="lg:col-span-5 studio-surface rounded-2xl p-7 sm:p-8">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#F2F1FA] mb-4">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Keamanan & Privasi Data</span>
              </div>
              <ul className="space-y-4 text-sm text-[#A6A7BD] leading-relaxed">
                <li className="pb-4 border-b border-white/[0.06]">
                  <strong className="text-[#F2F1FA] font-medium block mb-1">API key tersimpan di server</strong>
                  Semua permintaan AI diproses melalui backend Node.js sehingga kunci akses tidak pernah terekspos di browser pengguna.
                </li>
                <li className="pb-4 border-b border-white/[0.06]">
                  <strong className="text-[#F2F1FA] font-medium block mb-1">Ruang kerja terisolasi per akun</strong>
                  Login dengan akun Google melalui Firebase menjaga agar riwayat, favorit, dan proyek hanya bisa diakses oleh pemilik akun.
                </li>
                <li>
                  <strong className="text-[#F2F1FA] font-medium block mb-1">Sumber riset transparan</strong>
                  Riset keyword menampilkan tautan web asli hasil pencarian dan tidak mengarang angka volume pencarian palsu.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Closing Conversion Block */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-8 pb-20 sm:pb-24">
          <div className="studio-surface rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F2F1FA]">
                Siap mulai produksi konten berikutnya?
              </h2>
              <p className="text-sm text-[#A6A7BD] mt-2 leading-relaxed">
                Masuk dengan akun Google untuk membuka seluruh workspace dan menyimpan hasil karya Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterStudio}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#9370FF] hover:bg-[#825CEB] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Buka Studio Sekarang</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.06] bg-[#0B0C16]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#85869D]">
          <div className="space-y-1">
            <p className="font-display font-semibold text-sm text-[#F2F1FA]">AI CREATOR STUDIO</p>
            <p>Created by MR.DAY · © 2026</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#fitur" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap">
              Fitur
            </a>
            <a href="#alur-kerja" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap">
              Alur Kerja
            </a>
            <a href="#model-gratis" className="hover:text-[#F2F1FA] transition-colors whitespace-nowrap">
              Model Gratis
            </a>
            <button
              type="button"
              onClick={onEnterStudio}
              className="text-[#9370FF] hover:text-[#D77CFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              Masuk Studio
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
