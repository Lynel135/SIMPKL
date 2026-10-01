'use client';

import { motion } from 'framer-motion';
import { LoginForm } from '@/components/auth/login-form';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { FaIcon } from '@/components/icons/brand-icon';
import {
  faGraduationCap,
  faClipboardCheck,
  faMapLocationDot,
} from '@fortawesome/free-solid-svg-icons';
import { LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';

const highlights = [
  {
    icon: faClipboardCheck,
    title: 'Jurnal Harian Digital',
    desc: 'Catat aktivitas PKL harian langsung dari HP, terpantau guru pembimbing.',
  },
  {
    icon: faMapLocationDot,
    title: 'Absensi Lokasi + Face ID',
    desc: 'Check-in terverifikasi lokasi instansi dan pengenalan wajah.',
  },
  {
    icon: faGraduationCap,
    title: 'Monitoring Terpusat',
    desc: 'Progres, heatmap, dan laporan PDF siap cetak dalam satu panel.',
  },
];

export default function LoginPage() {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={staggerContainer(0.12)}
      className="w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-xl grid lg:grid-cols-2"
    >
      {/* Panel brand — deep teal, dot pattern + watermark FA */}
      <motion.div
        variants={fadeUp}
        className={cn(
          'relative hidden lg:flex flex-col justify-between overflow-hidden p-10 text-white',
          'bg-gradient-to-br from-teal-950 via-teal-900 to-teal-800',
          'dark:from-teal-950 dark:via-[#0B2826] dark:to-[#06201E]',
        )}
        aria-hidden="true"
      >
        {/* dot pattern */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />
        {/* watermark FA */}
        <div className="pointer-events-none absolute -bottom-10 -right-10 opacity-10">
          <FaIcon icon={faGraduationCap} size="xl" className="!h-56 !w-56" />
        </div>

        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
            <LayoutGrid className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight">SIMPKL</p>
            <p className="text-xs text-teal-100/80">Sistem Monitoring PKL Sekolah</p>
          </div>
        </div>

        <div className="relative space-y-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-200/70">
              Praktik Kerja Lapangan
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight leading-tight">
              Satu panel untuk seluruh perjalanan PKL siswa.
            </h2>
          </div>
          <ul className="space-y-5">
            {highlights.map((h) => (
              <li key={h.title} className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                  <FaIcon icon={h.icon} size="md" className="text-teal-100" />
                </div>
                <div>
                  <p className="text-sm font-bold">{h.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-teal-100/75">
                    {h.desc}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-teal-100/60">
          Sekolah • Guru Pembimbing • Siswa — terhubung dalam satu alur.
        </p>
      </motion.div>

      {/* Panel form */}
      <motion.div
        variants={fadeUp}
        className="flex flex-col justify-center gap-6 p-6 sm:p-8 md:p-10"
      >
        {/* Brand mini — tampil hanya di mobile */}
        <div className="flex lg:hidden items-center gap-3">
          <motion.div
            initial={{ scale: 0, rotate: -8 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
          >
            <LayoutGrid className="h-5 w-5" />
          </motion.div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-foreground">
              SIMPKL
            </p>
            <p className="text-xs text-muted-foreground">Sistem Monitoring PKL</p>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Selamat datang kembali
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Masuk untuk mengelola jurnal dan absensi PKL.
          </p>
        </div>

        <LoginForm />

        <p className="text-center text-xs text-muted-foreground">
          Kendala masuk? Hubungi guru pembimbing atau admin sekolah.
        </p>
      </motion.div>
    </motion.div>
  );
}
