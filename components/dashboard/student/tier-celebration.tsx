'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FaIcon } from '@/components/icons/brand-icon';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { RewardState } from '@/lib/rewards';

/**
 * Apresiasi murni sisi browser:
 * - Deteksi kenaikan tier antar kunjungan (localStorage) → overlay selamat + toast.
 * - Deteksi rekor streak baru → toast.
 * Kunjungan pertama hanya menyimpan baseline (kalkulasi retroaktif tidak dianggap naik tier).
 */
export function TierCelebration({
  rewards,
  userId,
}: {
  rewards: RewardState | null;
  userId: string;
}) {
  const reduceMotion = useReducedMotion();
  const [celebrating, setCelebrating] = useState<RewardState['tier'] | null>(null);

  useEffect(() => {
    if (!rewards || !userId || typeof window === 'undefined') return;
    const tierKey = `simpkl-tier-${userId}`;
    const streakKey = `simpkl-best-streak-${userId}`;

    // ── Tier-up ──
    const storedTierRaw = window.localStorage.getItem(tierKey);
    if (storedTierRaw === null) {
      window.localStorage.setItem(tierKey, String(rewards.tierIndex));
    } else {
      const storedTier = Number(storedTierRaw);
      if (rewards.tierIndex > storedTier) {
        window.localStorage.setItem(tierKey, String(rewards.tierIndex));
        setCelebrating(rewards.tier);
        toast.success(`Selamat! Naik ke tier ${rewards.tier.name}`);
      } else if (rewards.tierIndex < storedTier) {
        // Tier turun (mis. periode baru dimulai) — perbarui senyap
        window.localStorage.setItem(tierKey, String(rewards.tierIndex));
      }
    }

    // ── Rekor streak ──
    const storedStreakRaw = window.localStorage.getItem(streakKey);
    const storedStreak = storedStreakRaw === null ? 0 : Number(storedStreakRaw);
    if (rewards.currentStreak > storedStreak) {
      window.localStorage.setItem(streakKey, String(rewards.currentStreak));
      if (storedStreakRaw !== null && rewards.currentStreak >= 3) {
        toast.success(`Rekor streak baru: ${rewards.currentStreak} hari!`);
      }
    }
  }, [rewards, userId]);

  // Tutup overlay otomatis
  useEffect(() => {
    if (!celebrating) return;
    const t = setTimeout(() => setCelebrating(null), 4200);
    return () => clearTimeout(t);
  }, [celebrating]);

  return (
    <AnimatePresence>
      {celebrating && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCelebrating(null)}
          role="status"
        >
          <motion.div
            className={cn(
              'flex max-w-sm flex-col items-center gap-4 rounded-3xl border-2 bg-card p-8 text-center shadow-2xl',
              celebrating.tile,
            )}
            initial={reduceMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0, rotate: -4 }}
            animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1, rotate: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
            transition={reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div
              className={cn(
                'flex h-20 w-20 items-center justify-center rounded-3xl border-2',
                celebrating.tile,
                celebrating.text,
              )}
            >
              <FaIcon icon={celebrating.icon} className="!h-9 !w-9" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Tier Baru Terbuka
              </p>
              <p className={cn('text-3xl font-extrabold tracking-tight', celebrating.text)}>
                {celebrating.name}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Terus kumpulkan XP dari jurnal & absensi!
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
