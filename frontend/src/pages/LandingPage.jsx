import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Camera,
  Download,
  MapPin,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  UserCheck,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import QiwLogo from "../components/ui/QiwLogo";

const TYPING_WORDS = [
  "Kuli bangunan",
  "Supir harian",
  "Servis AC",
  "Tukang listrik",
  "Teknisi laptop",
];

const STEPS = [
  {
    num: "01",
    icon: Search,
    title: "Cari jasa terdekat",
    desc: "Ketik layanan yang kamu butuhkan. Sistem menampilkan Mitra terverifikasi di sekitar lokasi kamu.",
  },
  {
    num: "02",
    icon: Wallet,
    title: "Pesan dengan estimasi biaya",
    desc: "Pilih durasi kerja, bayar DP 40% sekarang atau pilih tunai saat selesai. Harga diketahui sebelum konfirmasi.",
  },
  {
    num: "03",
    icon: MapPin,
    title: "Mitra datang dan bekerja",
    desc: "Mitra menuju lokasi kamu. Pantau status, hubungi lewat chat, dan terima notifikasi real-time.",
  },
  {
    num: "04",
    icon: Camera,
    title: "Selesai dengan bukti dan ulasan",
    desc: "Mitra dan Customer sama-sama foto sebagai bukti pekerjaan selesai. Lalu beri ulasan untuk Mitra.",
  },
];

const SERVICE_TIERS = [
  {
    label: "Umum",
    color: "bg-surface",
    textColor: "text-ink-700",
    badgeClass: "bg-line text-ink-700",
    items: ["Kuli bangunan", "Kuli serabutan", "Kuli angkut"],
  },
  {
    label: "Menengah",
    color: "bg-accent-light",
    textColor: "text-accent-dark",
    badgeClass: "bg-accent text-ink-900",
    items: [
      "Perawatan dan pelayanan",
      "Supir kendaraan",
      "Servis elektronik dan mesin",
    ],
  },
  {
    label: "Tinggi",
    color: "bg-link-light",
    textColor: "text-link-dark",
    badgeClass: "bg-link text-white",
    items: ["Kesehatan dan pelayanan", "Teknologi dan manufaktur"],
  },
];

const TRUST_POINTS = [
  {
    icon: UserCheck,
    title: "Mitra terverifikasi",
    desc: "Setiap Mitra wajib unggah KTP, foto diri, dan bukti keahlian. Admin meninjau sebelum akun disetujui.",
  },
  {
    icon: Shield,
    title: "DP ditahan platform",
    desc: "Pembayaran DP masuk ke platform, bukan langsung ke Mitra. Saldo Mitra baru dicairkan setelah pekerjaan selesai.",
  },
  {
    icon: Camera,
    title: "Bukti foto wajib",
    desc: "Customer wajib unggah minimal 3 foto saat pekerjaan berlangsung. Foto ini jadi dasar penyelesaian sengketa.",
  },
  {
    icon: Star,
    title: "Rating dan ulasan",
    desc: "Setiap order selesai bisa diberi ulasan. Mitra dengan reputasi buruk ditangguhkan otomatis.",
  },
];

export default function LandingPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-dvh bg-canvas font-sans text-ink-900">
      <LandingNav />
      <HeroSection reduceMotion={reduceMotion} />
      <HowItWorksSection reduceMotion={reduceMotion} />
      <TrustSection reduceMotion={reduceMotion} />
      <LandingFooter />
    </div>
  );
}

function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-200 ${
        scrolled ? "bg-canvas/90 shadow-sm backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-2">
          <QiwLogo className="h-9 w-9" showBorder={false} />
          <span
            className={`text-lg font-extrabold tracking-tight transition-colors ${scrolled ? "text-ink-900" : "text-white"}`}
          >
            QIW
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className={`hidden h-9 items-center rounded-btn px-4 text-sm font-semibold transition-colors active:scale-95 sm:flex ${
              scrolled
                ? "text-ink-700 hover:bg-surface"
                : "text-white/90 hover:bg-white/10"
            }`}
          >
            Masuk
          </Link>
          <Link
            to="/daftar"
            className={`flex h-9 items-center rounded-btn px-4 text-sm font-semibold transition-colors active:scale-95 ${
              scrolled
                ? "bg-brand text-white hover:bg-brand-hover"
                : "bg-white text-brand hover:bg-white/90"
            }`}
          >
            Daftar gratis
          </Link>
        </div>
      </div>
    </header>
  );
}

// ─── Animasi typing ───────────────────────────────────────────────────────────

function TypingText({ words, reduceMotion }) {
  const [wordIdx, setWordIdx] = useState(0);
  const [displayed, setDisplayed] = useState("");
  const [phase, setPhase] = useState("typing"); // typing | pause | deleting

  useEffect(() => {
    if (reduceMotion) {
      setDisplayed(words[0]);
      return;
    }

    const word = words[wordIdx];

    if (phase === "typing") {
      if (displayed.length < word.length) {
        const t = setTimeout(
          () => setDisplayed(word.slice(0, displayed.length + 1)),
          60,
        );
        return () => clearTimeout(t);
      } else {
        const t = setTimeout(() => setPhase("pause"), 1800);
        return () => clearTimeout(t);
      }
    }

    if (phase === "pause") {
      const t = setTimeout(() => setPhase("deleting"), 400);
      return () => clearTimeout(t);
    }

    if (phase === "deleting") {
      if (displayed.length > 0) {
        const t = setTimeout(() => setDisplayed(displayed.slice(0, -1)), 35);
        return () => clearTimeout(t);
      } else {
        setWordIdx((i) => (i + 1) % words.length);
        setPhase("typing");
      }
    }
  }, [displayed, phase, wordIdx, words, reduceMotion]);

  return (
    <span className="text-accent">
      {displayed}
      <span
        className="ml-0.5 inline-block h-[0.9em] w-[3px] translate-y-[0.05em] rounded-sm bg-accent align-middle"
        style={{
          animation: reduceMotion ? "none" : "qiw-blink 1s step-end infinite",
        }}
        aria-hidden="true"
      />
      <style>{`
        @keyframes qiw-blink { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>
    </span>
  );
}

// ─── Animasi Q desktop ────────────────────────────────────────────────────────

/**
 * Huruf Q dari logo.svg (dua lengkungan + ekor kuning), dianimasikan dengan
 * stroke-dashoffset draw-on. Hanya tampil di lg+ agar tidak memenuhi mobile.
 */
function AnimatedQMark({ reduceMotion }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const tailRef = useRef(null);

  useEffect(() => {
    if (reduceMotion) return;
    const els = [outerRef.current, innerRef.current, tailRef.current].filter(
      Boolean,
    );
    els.forEach((el) => {
      const len = el.getTotalLength?.() ?? el.getAttribute("data-len") ?? 400;
      el.style.strokeDasharray = len;
      el.style.strokeDashoffset = len;
      el.style.transition = "none";
    });

    // Animasi berurutan: outer → inner → tail
    const delays = [0, 500, 900];
    const durations = [800, 800, 400];
    els.forEach((el, i) => {
      setTimeout(() => {
        el.style.transition = `stroke-dashoffset ${durations[i]}ms cubic-bezier(0.4,0,0.2,1)`;
        el.style.strokeDashoffset = "0";
      }, delays[i]);
    });

    // Loop: fade out lalu draw lagi setiap 5 detik
    const loop = setInterval(() => {
      els.forEach((el, i) => {
        const len = el.strokeDasharray ?? el.style.strokeDasharray;
        el.style.transition = `stroke-dashoffset 300ms ease-in`;
        el.style.strokeDashoffset = el.style.strokeDasharray;
        setTimeout(() => {
          el.style.transition = `stroke-dashoffset ${durations[i]}ms cubic-bezier(0.4,0,0.2,1)`;
          el.style.strokeDashoffset = "0";
        }, delays[i] + 400);
      });
    }, 5000);

    return () => clearInterval(loop);
  }, [reduceMotion]);

  return (
    <div
      className="hidden select-none lg:flex lg:items-center lg:justify-center"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        className="h-80 w-80 xl:h-96 xl:w-96 drop-shadow-sm"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Tile putih — sama seperti logo.svg, supaya biru/merah tetap kontras di atas background hero */}
        <rect
          x="1"
          y="1"
          width="118"
          height="118"
          rx="30"
          fill="#FFFFFF"
          stroke="#E8E6E3"
          strokeWidth="2"
        />
        {/* Lingkaran luar — biru */}
        <polyline
          ref={outerRef}
          data-len="220"
          points="47.2,23.2 50.1,22.5 53.0,22.1 56.0,22.0 59.0,22.1 61.9,22.5 64.8,23.2 67.6,24.1 70.4,25.2 73.0,26.6 75.5,28.1 77.9,30.0 80.0,32.0 82.0,34.1 83.9,36.5 85.4,39.0 86.8,41.6 87.9,44.4 88.8,47.2 89.5,50.1 89.9,53.0 90.0,56.0 89.9,59.0 89.5,61.9 88.8,64.8 87.9,67.6 86.8,70.4 85.4,73.0 83.9,75.5 82.0,77.9 80.0,80.0 77.9,82.0 75.5,83.9 73.0,85.4 70.4,86.8 67.6,87.9 64.8,88.8"
          stroke="#1F5FD6"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Lingkaran dalam — merah */}
        <polyline
          ref={innerRef}
          data-len="220"
          points="64.8,23.2 61.9,22.5 59.0,22.1 56.0,22.0 53.0,22.1 50.1,22.5 47.2,23.2 44.4,24.1 41.6,25.2 39.0,26.6 36.5,28.1 34.1,30.0 32.0,32.0 30.0,34.1 28.1,36.5 26.6,39.0 25.2,41.6 24.1,44.4 23.2,47.2 22.5,50.1 22.1,53.0 22.0,56.0 22.1,59.0 22.5,61.9 23.2,64.8 24.1,67.6 25.2,70.4 26.6,73.0 28.1,75.5 30.0,77.9 32.0,80.0 34.1,82.0 36.5,83.9 39.0,85.4 41.6,86.8 44.4,87.9 47.2,88.8"
          stroke="#E5322D"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Ekor — kuning */}
        <line
          ref={tailRef}
          data-len="45"
          x1="65.5"
          y1="66.2"
          x2="94.1"
          y2="96.8"
          stroke="#FFC629"
          strokeWidth="14.25"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

// ─── Gelombang bergerak ───────────────────────────────────────────────────────

function WavesDivider() {
  return (
    <div
      className="absolute inset-x-0 bottom-0 overflow-hidden"
      style={{ height: "90px" }}
    >
      <svg
        viewBox="0 0 1440 90"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 w-full"
        preserveAspectRatio="none"
        style={{ height: "90px" }}
      >
        {/* Gelombang belakang — lebih transparan, lebih lambat */}
        <path
          fill="rgba(247,246,244,0.4)"
          style={{
            animation: "qiw-wave-back 7s ease-in-out infinite alternate",
          }}
        >
          <animate
            attributeName="d"
            dur="7s"
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.45 0 0.55 1; 0.45 0 0.55 1"
            values="
              M0 60 Q180 20 360 60 Q540 100 720 60 Q900 20 1080 60 Q1260 100 1440 60 L1440 90 L0 90 Z;
              M0 60 Q180 100 360 60 Q540 20 720 60 Q900 100 1080 60 Q1260 20 1440 60 L1440 90 L0 90 Z;
              M0 60 Q180 20 360 60 Q540 100 720 60 Q900 20 1080 60 Q1260 100 1440 60 L1440 90 L0 90 Z
            "
          />
        </path>
        {/* Gelombang depan — penuh warna, lebih cepat */}
        <path fill="#F7F6F4">
          <animate
            attributeName="d"
            dur="5s"
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.45 0 0.55 1; 0.45 0 0.55 1"
            values="
              M0 70 Q360 30 720 70 Q1080 110 1440 70 L1440 90 L0 90 Z;
              M0 70 Q360 110 720 70 Q1080 30 1440 70 L1440 90 L0 90 Z;
              M0 70 Q360 30 720 70 Q1080 110 1440 70 L1440 90 L0 90 Z
            "
          />
        </path>
      </svg>
      <style>{`
        @keyframes qiw-wave-back {
          from { transform: translateX(0); }
          to   { transform: translateX(-40px); }
        }
      `}</style>
    </div>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function HeroSection({ reduceMotion }) {
  const [installable, setInstallable] = useState(false);
  const [iosGuide, setIosGuide] = useState(false);
  const isIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !window.navigator.standalone;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone;

  useEffect(() => {
    const sync = () => setInstallable(Boolean(window.qiwPwa?.canInstall()));
    sync();
    window.addEventListener("qiw:pwa-install-available", sync);
    window.addEventListener("qiw:pwa-installed", () => setInstallable(false));
    return () => window.removeEventListener("qiw:pwa-install-available", sync);
  }, []);

  const handleInstall = async () => {
    if (isIos) {
      setIosGuide(true);
      return;
    }
    await window.qiwPwa?.install();
    setInstallable(false);
  };

  const showInstallBtn = !isStandalone && (installable || isIos);

  return (
    <section className="relative overflow-hidden bg-brand pb-28 pt-24 md:pb-36 md:pt-32">
      {/* Konten hero — grid 2 kolom di desktop */}
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 md:px-6 lg:grid-cols-2">
        {/* Kolom kiri — teks */}
        <div>
          {/* Headline */}
          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="text-4xl font-extrabold leading-tight tracking-tight text-white md:text-5xl lg:text-6xl"
            style={{ letterSpacing: "-0.02em" }}
          >
            Tenaga harian
            <br />
            <TypingText words={TYPING_WORDS} reduceMotion={reduceMotion} />
            <br />
            <span className="text-white/90">siap hari ini.</span>
          </motion.h1>

          {/* Subtext */}
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mt-5 max-w-lg text-base leading-relaxed text-white/80 md:text-lg"
          >
            Pesan jasa harian dengan harga diketahui di awal. Bayar DP 40%
            sekarang atau tunai saat selesai.
          </motion.p>

          {/* CTA */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.18 }}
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
        </div>

        {/* Kolom kanan — animasi Q (hanya desktop) */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <AnimatedQMark reduceMotion={reduceMotion} />
        </motion.div>
      </div>

      {/* Gelombang bergerak */}
      <WavesDivider />

      {/* iOS guide sheet */}
      <AnimatePresence>
        {iosGuide && <IosGuide onClose={() => setIosGuide(false)} />}
      </AnimatePresence>
    </section>
  );
}

// ─── Cara kerja + layanan ─────────────────────────────────────────────────────

function HowItWorksSection({ reduceMotion }) {
  return (
    <section className="bg-surface py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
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
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.3, delay: i * 0.07 }}
                className="flex flex-col gap-3 rounded-2xl bg-canvas p-5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-extrabold tabular-nums text-brand opacity-30">
                    {step.num}
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light">
                    <step.icon
                      size={18}
                      strokeWidth={1.75}
                      className="text-brand"
                      aria-hidden="true"
                    />
                  </span>
                </div>
                <p className="text-sm font-bold text-ink-900">{step.title}</p>
                <p className="text-sm leading-relaxed text-ink-500">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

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
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.3, delay: i * 0.08 }}
                className={`rounded-2xl p-5 ${tier.color}`}
              >
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${tier.badgeClass}`}
                >
                  {tier.label}
                </span>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {tier.items.map((item) => (
                    <li
                      key={item}
                      className={`flex items-center gap-2 text-sm font-medium ${tier.textColor}`}
                    >
                      <Wrench
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="shrink-0 opacity-50"
                      />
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
  const isIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !window.navigator.standalone;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone;

  useEffect(() => {
    const sync = () => setInstallable(Boolean(window.qiwPwa?.canInstall()));
    sync();
    window.addEventListener("qiw:pwa-install-available", sync);
    return () => window.removeEventListener("qiw:pwa-install-available", sync);
  }, []);

  const handleInstall = async () => {
    if (isIos) {
      setIosGuide(true);
      return;
    }
    await window.qiwPwa?.install();
    setInstallable(false);
  };

  const showInstallBtn = !isStandalone && (installable || isIos);

  return (
    <section className="bg-canvas py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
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
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.3, delay: i * 0.07 }}
                className="flex flex-col gap-3 rounded-2xl bg-surface p-5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-link-light">
                  <p.icon
                    size={20}
                    strokeWidth={1.75}
                    className="text-link"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-sm font-bold text-ink-900">{p.title}</p>
                <p className="text-sm leading-relaxed text-ink-500">{p.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Jadi Mitra */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-60px" }}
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
            viewport={{ once: true, margin: "-60px" }}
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
                <p className="text-sm font-semibold text-success">
                  Aplikasi sudah terpasang.
                </p>
              ) : (
                <p className="text-sm text-ink-500">
                  Buka di Chrome (Android) atau Safari (iOS) untuk memasang
                  aplikasi.
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {iosGuide && <IosGuide onClose={() => setIosGuide(false)} />}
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
              <p className="text-sm font-extrabold tracking-tight text-ink-900">
                QIW
              </p>
              <p className="text-xs text-ink-500">Jasa Harian On-Demand</p>
            </div>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            <Link
              to="/login"
              className="text-sm text-ink-500 hover:text-ink-900"
            >
              Masuk
            </Link>
            <Link
              to="/daftar"
              className="text-sm text-ink-500 hover:text-ink-900"
            >
              Daftar Customer
            </Link>
            <Link
              to="/daftar-mitra"
              className="text-sm text-ink-500 hover:text-ink-900"
            >
              Daftar Mitra
            </Link>
            <Link
              to="/syarat-ketentuan"
              className="text-sm text-ink-500 hover:text-ink-900"
            >
              Syarat dan Ketentuan
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

// ─── iOS Guide (shared) ───────────────────────────────────────────────────────

function IosGuide({ onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end bg-ink-900/60"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        exit={{ y: 100 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-canvas p-6"
      >
        <div className="mb-1 flex items-center justify-between">
          <p className="text-base font-extrabold text-ink-900">
            Pasang di iPhone / iPad
          </p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-500 active:scale-90"
            aria-label="Tutup"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <ol className="mt-4 flex flex-col gap-3">
          {[
            "Ketuk ikon Bagikan (kotak dengan panah ke atas) di bagian bawah Safari.",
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
