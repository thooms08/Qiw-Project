import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Camera,
  CheckCircle,
  ChevronDown,
  Download,
  MapPin,
  MessageCircle,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  UserCheck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import QiwLogo from '../components/ui/QiwLogo';

// ─── Data ────────────────────────────────────────────────────────────────────

const STEPS = [
  {
    num: '01',
    icon: Search,
    title: 'Cari jasa terdekat',
    desc: 'Ketik layanan yang kamu butuhkan. Sistem menampilkan Mitra yang sudah terverifikasi di sekitar lokasi kamu.',
  },
  {
    num: '02',
    icon: Wallet,
    title: 'Pesan dengan estimasi biaya',
    desc: 'Pilih durasi kerja, bayar DP 40% sekarang atau pilih tunai saat selesai. Harga sudah tertera sebelum kamu konfirmasi.',
  },
  {
    num: '03',
    icon: MapPin,
    title: 'Mitra datang dan bekerja',
    desc: 'Mitra menuju lokasi kamu. Kamu bisa pantau status, hubungi Mitra lewat chat, dan terima notifikasi real-time.',
  },
  {
    num: '04',
    icon: Camera,
    title: 'Selesai dengan bukti dan ulasan',
    desc: 'Mitra dan Customer sama-sama foto sebagai bukti pekerjaan selesai. Lalu beri ulasan untuk Mitra.',
  },
];

const SERVICE_TIERS = [
  {
    label: 'Umum',
    color: 'bg-surface',
    textColor: 'text-ink-700',
    badgeClass: 'bg-line text-ink-700',
    items: ['Kuli bangunan', 'Kuli serabutan', 'Kuli angkut'],
  },
  {
    label: 'Menengah',
    color: 'bg-accent-light',
    textColor: 'text-accent-dark',
    badgeClass: 'bg-accent text-ink-900',
    items: ['Perawatan dan pelayanan', 'Supir kendaraan', 'Servis elektronik dan mesin'],
  },
  {
    label: 'Tinggi',
    color: 'bg-link-light',
    textColor: 'text-link-dark',
    badgeClass: 'bg-link text-white',
    items: ['Kesehatan dan pelayanan', 'Teknologi dan pemrograman', 'Manajemen dan akuntansi'],
  },
];

const TRUST_POINTS = [
  {
    icon: UserCheck,
    title: 'Mitra terverifikasi',
    desc: 'Setiap Mitra wajib unggah KTP, foto diri, dan bukti keahlian. Admin meninjau sebelum akun disetujui.',
  },
  {
    icon: Shield,
    title: 'DP ditahan platform',
    desc: 'Pembayaran DP masuk ke platform, bukan langsung ke Mitra. Saldo Mitra baru dicairkan setelah pekerjaan selesai.',
  },
  {
    icon: Camera,
    title: 'Bukti foto wajib',
    desc: 'Customer wajib unggah minimal 3 foto saat pekerjaan berlangsung. Foto ini jadi dasar penyelesaian sengketa.',
  },
  {
    icon: Star,
    title: 'Rating dan ulasan',
    desc: 'Setiap order selesai bisa diberi ulasan. Mitra dengan reputasi buruk ditangguhkan otomatis.',
  },
];

// ─── Komponen utama ───────────────────────────────────────────────────────────

export default function LandingPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-dvh bg-canvas font-sans text-ink-900">
      {/* Nav */}
      <LandingNav />

      {/* Section 1: Hero */}
      <HeroSection reduceMotion={reduceMotion} />

      {/* Section 2: Cara kerja + layanan */}
      <HowItWorksSection reduceMotion={reduceMotion} />

      {/* Section 3: Kepercayaan + Mitra */}
      <TrustSection reduceMotion={reduceMotion} />

      {/* Section 4: Footer */}
      <LandingFooter />
    </div>
  );
}

// ─── Nav ─────────────────────────────────────────────────────────────────────

function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-canvas/90 shadow-sm backdrop-blur-md'
          : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-2">
          <QiwLogo className="h-9 w-9" showBorder={false} />
          <span className="text-lg font-extrabold tracking-tight text-ink-900">QIW</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden h-9 items-center rounded-btn px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-surface active:scale-95 sm:flex"
          >
            Masuk
          </Link>
          <Link
            to="/daftar"
            className="flex h-9 items-center rounded-btn bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:scale-95"
          >
            Daftar gratis
          </Link>
        </div>
      </div>
    </header>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function HeroSection({ reduceMotion }) {
  const [installable, setInstallable] = useState(false);
  const [iosGuide, setIosGuide] = useState(false);
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

  useEffect(() => {
    const sync = () => setInstallable(Boolean(window.qiwPwa?.canInstall()));
    sync();
    window.addEventListener('qiw:pwa-install-available', sync);
    window.addEventListener('qiw:pwa-installed', () => setInstallable(false));
    return () => {
      window.removeEventListener('qiw:pwa-install-available', sync);
    };
  }, []);

  const handleInstall = async () => {
    if (isIos) { setIosGuide(true); return; }
    await window.qiwPwa?.install();
    setInstallable(false);
  };

  const showInstallBtn = !isStandalone && (installable || isIos);

  return (
    <section className="relative overflow-hidden bg-brand pb-32 pt-24 md:pb-40 md:pt-32">
      {/* Motif lingkaran dekoratif */}
      <svg
        className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 select-none opacity-[0.07] md:h-[28rem] md:w-[28rem]"
        viewBox="0 0 320 320"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="160" cy="160" r="146" stroke="white" strokeWidth="2" />
        <circle cx="160" cy="160" r="104" stroke="white" strokeWidth="2" />
        <circle cx="160" cy="160" r="62" stroke="white" strokeWidth="20" />
      </svg>
      <svg
        className="pointer-events-none absolute -bottom-10 -left-16 h-64 w-64 select-none opacity-[0.05]"
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="128" cy="128" r="118" stroke="white" strokeWidth="2" />
        <circle cx="128" cy="128" r="78" stroke="white" strokeWidth="2" />
      </svg>

      <div className="relative mx-auto max-w-6xl px-4 md:px-6">
        <div className="max-w-2xl">
          {/* Badge */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
            Jasa harian terdekat, bayar setelah selesai
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="text-4xl font-extrabold leading-tight tracking-tight text-white md:text-5xl lg:text-6xl"
            style={{ letterSpacing: '-0.02em' }}
          >
            Tenaga harian
            <br />
            <span className="text-accent">terpercaya,</span>
            <br />
            siap hari ini.
          </motion.h1>

          {/* Subtext */}
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mt-4 max-w-lg text-base leading-relaxed text-white/80 md:text-lg"
          >
            Pesan kuli bangunan, supir, servis AC, dan puluhan jenis jasa lain. Harga diketahui di awal, bayar DP 40% atau tunai saat selesai.
          </motion.p>

          {/* CTA */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.15 }}
            className="mt-8 flex flex-wrap gap-3"
          >
            <Link
              to="/daftar"
              className="flex h-12 items-center gap-2 rounded-btn bg-white px-6 text-sm font-bold text-brand shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-float active:scale-95"
            >
              Daftar sekarang
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            </Link>
            <Link
              to="/login"
              className="flex h-12 items-center rounded-btn border border-white/30 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 active:scale-95"
            >
              Masuk
            </Link>
            {showInstallBtn && (
              <button
                type="button"
                onClick={handleInstall}
                className="flex h-12 items-center gap-2 rounded-btn bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20 active:scale-95"
              >
                <Download size={16} strokeWidth={2} aria-hidden="true" />
                Pasang Aplikasi
              </button>
            )}
          </motion.div>

          {/* Poin singkat */}
          <motion.ul
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.25 }}
            className="mt-8 flex flex-wrap gap-x-5 gap-y-2"
          >
            {['Mitra terverifikasi KTP', 'DP aman di platform', 'Bukti foto wajib'].map((t) => (
              <li key={t} className="flex items-center gap-1.5 text-sm text-white/80">
                <CheckCircle size={14} strokeWidth={2.5} className="text-accent" aria-hidden="true" />
                {t}
              </li>
            ))}
          </motion.ul>
        </div>
      </div>

      {/* Gelombang pembatas */}
      <div className="absolute inset-x-0 bottom-0">
        <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full" preserveAspectRatio="none">
          <path d="M0 80 L0 40 Q360 0 720 40 Q1080 80 1440 40 L1440 80 Z" fill="#F7F6F4" />
        </svg>
      </div>

      {/* iOS guide sheet */}
      <AnimatePresence>
        {iosGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/60"
            onClick={() => setIosGuide(false)}
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-canvas p-6"
            >
              <div className="mb-1 flex items-center justify-between">
                <p className="text-base font-extrabold text-ink-900">Pasang di iPhone / iPad</p>
                <button
                  type="button"
                  onClick={() => setIosGuide(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-500 active:scale-90"
                  aria-label="Tutup"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
              <ol className="mt-4 flex flex-col gap-3">
                {[
                  'Ketuk ikon Bagikan (kotak dengan panah ke atas) di bagian bawah Safari.',
                  'Gulir ke bawah dan pilih "Tambah ke Layar Utama".',
                  'Ketuk "Tambah" di pojok kanan atas.',
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink-700">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-link-light text-xs font-bold text-link">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// ─── Cara kerja + layanan ─────────────────────────────────────────────────────

function HowItWorksSection({ reduceMotion }) {
  return (
    <section className="bg-surface py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">

        {/* Cara kerja */}
        <div className="mb-16">
          <SectionLabel>Cara kerja</SectionLabel>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
            Empat langkah, pekerjaan selesai.
          </h2>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.num}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.3, delay: i * 0.07 }}
                className="flex flex-col gap-3 rounded-2xl bg-canvas p-5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-extrabold tabular-nums text-brand opacity-30">
                    {step.num}
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light">
                    <step.icon size={18} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-sm font-bold text-ink-900">{step.title}</p>
                <p className="text-sm leading-relaxed text-ink-500">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Layanan */}
        <div>
          <SectionLabel>Jenis layanan</SectionLabel>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
            Tiga tingkat layanan, semua bisa dipesan.
          </h2>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {SERVICE_TIERS.map((tier, i) => (
              <motion.div
                key={tier.label}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.3, delay: i * 0.08 }}
                className={`rounded-2xl p-5 ${tier.color}`}
              >
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${tier.badgeClass}`}>
                  {tier.label}
                </span>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {tier.items.map((item) => (
                    <li key={item} className={`flex items-center gap-2 text-sm font-medium ${tier.textColor}`}>
                      <Wrench size={14} strokeWidth={2} aria-hidden="true" className="shrink-0 opacity-50" />
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Kepercayaan + Mitra ──────────────────────────────────────────────────────

function TrustSection({ reduceMotion }) {
  const [installable, setInstallable] = useState(false);
  const [iosGuide, setIosGuide] = useState(false);
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

  useEffect(() => {
    const sync = () => setInstallable(Boolean(window.qiwPwa?.canInstall()));
    sync();
    window.addEventListener('qiw:pwa-install-available', sync);
    return () => window.removeEventListener('qiw:pwa-install-available', sync);
  }, []);

  const handleInstall = async () => {
    if (isIos) { setIosGuide(true); return; }
    await window.qiwPwa?.install();
    setInstallable(false);
  };

  const showInstallBtn = !isStandalone && (installable || isIos);

  return (
    <section className="bg-canvas py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">

        {/* Kepercayaan */}
        <div className="mb-16">
          <SectionLabel>Aman dan transparan</SectionLabel>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
            Dibuat agar kamu tenang memesan.
          </h2>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_POINTS.map((p, i) => (
              <motion.div
                key={p.title}
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.3, delay: i * 0.07 }}
                className="flex flex-col gap-3 rounded-2xl bg-surface p-5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-link-light">
                  <p.icon size={20} strokeWidth={1.75} className="text-link" aria-hidden="true" />
                </span>
                <p className="text-sm font-bold text-ink-900">{p.title}</p>
                <p className="text-sm leading-relaxed text-ink-500">{p.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Ajakan Mitra + Pasang Aplikasi */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Jadi Mitra */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.35 }}
            className="flex flex-col justify-between gap-6 overflow-hidden rounded-2xl bg-brand p-6 md:p-8"
          >
            <div>
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                Untuk Mitra
              </span>
              <h3 className="mt-3 text-xl font-extrabold leading-tight tracking-tight text-white md:text-2xl">
                Punya keahlian? Mulai terima orderan hari ini.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                Daftar gratis, unggah KTP dan bukti keahlian, tunggu verifikasi admin, lalu terima pesanan dari Customer di sekitar kamu.
              </p>
            </div>
            <Link
              to="/daftar-mitra"
              className="inline-flex w-fit items-center gap-2 rounded-btn bg-white px-5 py-2.5 text-sm font-bold text-brand transition-all hover:-translate-y-0.5 hover:shadow-float active:scale-95"
            >
              Daftar sebagai Mitra
              <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
            </Link>
          </motion.div>

          {/* Pasang Aplikasi */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.35 }}
            className="flex flex-col justify-between gap-6 rounded-2xl bg-link-light p-6 md:p-8"
          >
            <div>
              <span className="inline-flex rounded-full bg-link/10 px-3 py-1 text-xs font-semibold text-link-dark">
                Pasang Aplikasi
              </span>
              <h3 className="mt-3 text-xl font-extrabold leading-tight tracking-tight text-ink-900 md:text-2xl">
                Buka QIW langsung dari layar utama.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">
                Pasang sebagai PWA untuk pengalaman seperti aplikasi native. Buka lebih cepat, bekerja lancar, tanpa perlu App Store.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {showInstallBtn ? (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="inline-flex w-fit items-center gap-2 rounded-btn bg-link px-5 py-2.5 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-float active:scale-95"
                >
                  <Smartphone size={15} strokeWidth={2} aria-hidden="true" />
                  Pasang Sekarang
                </button>
              ) : isStandalone ? (
                <p className="text-sm font-semibold text-success">Aplikasi sudah terpasang.</p>
              ) : (
                <p className="text-sm text-ink-500">
                  Buka halaman ini di browser Chrome (Android) atau Safari (iOS) untuk memasang aplikasi.
                </p>
              )}

              <div className="flex items-center gap-2 text-xs text-ink-400">
                <ShieldCheck size={12} strokeWidth={2} aria-hidden="true" />
                Tidak membutuhkan App Store. Gratis.
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* iOS guide */}
      <AnimatePresence>
        {iosGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/60"
            onClick={() => setIosGuide(false)}
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-canvas p-6"
            >
              <div className="mb-1 flex items-center justify-between">
                <p className="text-base font-extrabold text-ink-900">Pasang di iPhone / iPad</p>
                <button
                  type="button"
                  onClick={() => setIosGuide(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-500 active:scale-90"
                  aria-label="Tutup"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
              <ol className="mt-4 flex flex-col gap-3">
                {[
                  'Ketuk ikon Bagikan (kotak dengan panah ke atas) di bagian bawah Safari.',
                  'Gulir ke bawah dan pilih "Tambah ke Layar Utama".',
                  'Ketuk "Tambah" di pojok kanan atas.',
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink-700">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-link-light text-xs font-bold text-link">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function LandingFooter() {
  return (
    <footer className="border-t border-line bg-surface py-10">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-2">
            <QiwLogo className="h-8 w-8" showBorder={false} />
            <div>
              <p className="text-sm font-extrabold tracking-tight text-ink-900">QIW</p>
              <p className="text-xs text-ink-500">Jasa Harian On-Demand</p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            <Link to="/login" className="text-sm text-ink-500 hover:text-ink-900">Masuk</Link>
            <Link to="/daftar" className="text-sm text-ink-500 hover:text-ink-900">Daftar Customer</Link>
            <Link to="/daftar-mitra" className="text-sm text-ink-500 hover:text-ink-900">Daftar Mitra</Link>
            <Link to="/syarat-ketentuan" className="text-sm text-ink-500 hover:text-ink-900">Syarat dan Ketentuan</Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <p className="text-xs text-ink-300">
            Platform ini menghubungkan Customer dengan Mitra tenaga harian. QIW tidak mempekerjakan Mitra secara langsung.
          </p>
        </div>
      </div>
    </footer>
  );
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function SectionLabel({ children }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand">
      <span className="h-px w-5 bg-brand" aria-hidden="true" />
      {children}
    </span>
  );
}
