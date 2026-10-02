import type { HeatmapDay } from './types-monitoring';
import type { Attendance } from './types';
import { faAward, faMedal, faGem, faCrown } from '@fortawesome/free-solid-svg-icons';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

/**
 * Reward engine SIMPKL — fungsi murni client-side.
 * Sumber data: heatmap penuh periode PKL + riwayat absensi.
 *
 * Aturan hari libur (dipakai di SEMUA hitungan):
 * - GRAY (libur/weekend/hari masa depan) & DARK_GRAY tidak menghasilkan XP,
 *   tidak dihitung sebagai hari kerja, dan TIDAK MEMUTUS streak.
 * - YELLOW (izin) & BLUE (sakit) = izin resmi: memberi XP kecil, tidak memutus streak.
 * - Hanya RED (alpa) yang memutus streak.
 */

export type RewardTierId = 'bronze' | 'silver' | 'epic' | 'legend';

export interface RewardTierDef {
  id: RewardTierId;
  name: string;
  icon: IconDefinition;
  /** % dari maxXp untuk membuka tier (bronze = partisipasi) */
  thresholdPct: number;
  /** Kelas tampilan dark-safe */
  tile: string;
  text: string;
  glow: string;
}

export const REWARD_TIERS: RewardTierDef[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    icon: faAward,
    thresholdPct: 0,
    tile: 'bg-amber-600/10 border-amber-600/30',
    text: 'text-amber-700 dark:text-amber-400',
    glow: 'shadow-amber-600/20',
  },
  {
    id: 'silver',
    name: 'Silver',
    icon: faMedal,
    thresholdPct: 40,
    tile: 'bg-slate-400/10 border-slate-400/30',
    text: 'text-slate-600 dark:text-slate-300',
    glow: 'shadow-slate-400/20',
  },
  {
    id: 'epic',
    name: 'Epic',
    icon: faGem,
    thresholdPct: 65,
    tile: 'bg-violet-500/10 border-violet-500/30',
    text: 'text-violet-600 dark:text-violet-300',
    glow: 'shadow-violet-500/20',
  },
  {
    id: 'legend',
    name: 'Legend',
    icon: faCrown,
    thresholdPct: 85,
    tile: 'bg-amber-400/15 border-amber-400/40',
    text: 'text-amber-500 dark:text-amber-300',
    glow: 'shadow-amber-400/30',
  },
];

export interface BadgeState {
  tier: RewardTierDef;
  unlocked: boolean;
  /** Label syarat untuk badge yang terkunci */
  requirement: string;
  /** Urutan tier (0–3) */
  order: number;
}

export interface RewardState {
  xp: number;
  maxXp: number;
  /** Persen XP terhadap maxXp (0–100) */
  xpPct: number;
  tier: RewardTierDef;
  tierIndex: number;
  nextTier: RewardTierDef | null;
  /** Progres ke tier berikutnya (0–100) */
  tierProgress: number;
  /** XP yang masih dibutuhkan ke tier berikutnya (null = tier tertinggi) */
  xpToNextTier: number | null;
  currentStreak: number;
  bestStreak: number;
  badges: BadgeState[];
  stats: {
    totalJournals: number;
    hadir: number;
    izin: number;
    sakit: number;
    alpa: number;
    onTime: number;
  };
}

const XP_JOURNAL = 10;
const XP_EXCUSED = 2; // izin / sakit (tetap disiplin lapor)
const XP_ON_TIME = 5;
const MAX_XP_PER_DAY = XP_JOURNAL + XP_ON_TIME; // 15

function isEffectiveStatus(status: HeatmapDay['status']): boolean {
  return status === 'GREEN' || status === 'RED' || status === 'YELLOW' || status === 'BLUE';
}

/**
 * Hitung reward lengkap dari heatmap periode + riwayat absensi.
 * Retroaktif: seluruh riwayat sejak awal periode langsung terhitung.
 */
export function computeRewardState(
  heatmap: HeatmapDay[],
  attendance: Attendance[] | null | undefined,
  todayStr: string,
): RewardState {
  const sorted = [...heatmap].sort((a, b) => a.date.localeCompare(b.date));

  let xp = 0;
  let totalWorkdays = 0;
  let hadir = 0;
  let izin = 0;
  let sakit = 0;
  let alpa = 0;

  for (const day of sorted) {
    if (isEffectiveStatus(day.status)) {
      // Hari kerja efektif (masa lalu / hari ini)
      totalWorkdays++;
      if (day.status === 'GREEN') {
        hadir++;
        xp += XP_JOURNAL;
      } else if (day.status === 'YELLOW') {
        izin++;
        xp += XP_EXCUSED;
      } else if (day.status === 'BLUE') {
        sakit++;
        xp += XP_EXCUSED;
      } else {
        alpa++;
      }
    } else if (day.date > todayStr && !day.event && !day.isOptionalWeekend) {
      // Hari kerja di masa depan ikut dihitung agar threshold tier stabil
      // sejak hari pertama (hari libur/weekend masa depan dikecualikan).
      totalWorkdays++;
    }
    // GRAY/DARK_GRAY masa lalu (libur/weekend) = netral, dilewati.
  }

  const onTime = attendance?.filter(a => a.status === 'on_time').length ?? 0;
  xp += onTime * XP_ON_TIME;

  const maxXp = Math.max(totalWorkdays * MAX_XP_PER_DAY, 1);
  const xpPct = Math.min(100, Math.round((xp / maxXp) * 100));

  // ---- Streak (hari libur/weekend/izin/sakit tidak memutus; alpa memutus) ----
  const walkStreak = (days: HeatmapDay[], fromEnd: boolean): number => {
    const seq = fromEnd ? [...days].reverse() : days;
    let streak = 0;
    for (const day of seq) {
      if (day.date > todayStr) continue; // masa depan diabaikan
      if (day.status === 'GREEN') {
        streak++;
      } else if (day.status === 'GRAY' || day.status === 'DARK_GRAY' || day.status === 'YELLOW' || day.status === 'BLUE') {
        continue; // libur/weekend/izin resmi/sakit: dilewati, TIDAK memutus
      } else if (day.status === 'RED') {
        // Hari ini yang belum diisi dianggap "belum selesai", bukan pemutus
        if (day.date === todayStr) continue;
        break;
      }
    }
    return streak;
  };

  const currentStreak = walkStreak(sorted, true);
  const bestStreak = walkStreak(sorted, false);

  // ---- Tier ----
  const journalCount = hadir;
  const unlockedById: Record<RewardTierId, boolean> = {
    bronze: journalCount >= 1,
    silver: xp >= maxXp * 0.4,
    epic: xp >= maxXp * 0.65,
    legend: xp >= maxXp * 0.85,
  };

  let tierIndex = 0;
  for (let i = REWARD_TIERS.length - 1; i >= 0; i--) {
    if (unlockedById[REWARD_TIERS[i].id]) {
      tierIndex = i;
      break;
    }
  }
  const tier = REWARD_TIERS[tierIndex];
  const nextTier = tierIndex < REWARD_TIERS.length - 1 ? REWARD_TIERS[tierIndex + 1] : null;

  const tierFloor = tier.id === 'bronze' ? 0 : maxXp * (tier.thresholdPct / 100);
  const nextFloor = nextTier ? maxXp * (nextTier.thresholdPct / 100) : maxXp;
  const tierProgress = nextTier
    ? Math.max(0, Math.min(100, Math.round(((xp - tierFloor) / Math.max(nextFloor - tierFloor, 1)) * 100)))
    : 100;
  const xpToNextTier = nextTier ? Math.max(0, Math.ceil(nextFloor) - xp) : null;

  const badges: BadgeState[] = REWARD_TIERS.map((t, i) => ({
    tier: t,
    unlocked: unlockedById[t.id],
    requirement:
      t.id === 'bronze'
        ? 'Isi 1 jurnal pertama'
        : `Capai ${t.thresholdPct}% dari ${maxXp} XP periode`,
    order: i,
  }));

  return {
    xp,
    maxXp,
    xpPct,
    tier,
    tierIndex,
    nextTier,
    tierProgress,
    xpToNextTier,
    currentStreak,
    bestStreak,
    badges,
    stats: {
      totalJournals: journalCount,
      hadir,
      izin,
      sakit,
      alpa,
      onTime,
    },
  };
}
