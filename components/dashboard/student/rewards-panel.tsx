'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FaIcon } from '@/components/icons/brand-icon';
import { faFire, faLock, faCrown, faGem } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/lib/utils';
import type { RewardState } from '@/lib/rewards';

export interface LeaderboardRow {
  rank: number;
  studentId: string;
  fullName: string;
  className: string;
  rate: number;
}

export interface HallOfFameEntry {
  studentId: string;
  fullName: string;
  className: string;
  rate: number;
  tier: 'epic' | 'legend';
}

export interface LeaderboardData {
  top: LeaderboardRow[];
  me: LeaderboardRow | null;
  hallOfFame?: HallOfFameEntry[];
}

function XpRing({ pct, className }: { pct: number; className?: string }) {
  const reduceMotion = useReducedMotion();
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className={cn('relative h-32 w-32 shrink-0', className)}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="10" className="stroke-muted" />
        <motion.circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-current"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: reduceMotion ? offset : circumference }}
          whileInView={!reduceMotion ? { strokeDashoffset: offset } : undefined}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold tracking-tight">{pct}%</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">XP</span>
      </div>
    </div>
  );
}

interface RewardsPanelProps {
  rewards: RewardState;
  studentName: string;
  leaderboard: LeaderboardData | null;
  isLeaderboardLoading: boolean;
}

export function RewardsPanel({ rewards, studentName, leaderboard, isLeaderboardLoading }: RewardsPanelProps) {
  const reduceMotion = useReducedMotion();
  const { tier, nextTier, tierProgress, xp, maxXp, currentStreak, bestStreak, badges, stats } = rewards;

  return (
    <motion.div initial="hidden" animate="visible" variants={staggerContainer(0.12)} className="space-y-6">
      {/* Tier hero + streak */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div variants={fadeUp} className="md:col-span-2">
          <Card className={cn('rounded-2xl border bg-card shadow-md ring-1 ring-black/5 dark:ring-white/10 overflow-hidden h-full', tier.tile, 'border')}>
            <CardContent className="p-6 flex flex-col sm:flex-row items-center gap-6">
              <div className={cn('flex h-24 w-24 items-center justify-center rounded-3xl border-2 shadow-lg', tier.tile, tier.text, tier.glow)}>
                <FaIcon icon={tier.icon} className="!h-11 !w-11" />
              </div>
              <div className="flex-1 min-w-0 text-center sm:text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Tier Saat Ini</p>
                <h2 className={cn('text-3xl font-extrabold tracking-tight', tier.text)}>{tier.name}</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {studentName} &bull; {xp} / {maxXp} XP periode
                </p>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                    <span>Progres tier</span>
                    <span>
                      {nextTier
                        ? `${tierProgress}% menuju ${nextTier.name}${rewards.xpToNextTier !== null ? ` · tinggal ${rewards.xpToNextTier} XP` : ''}`
                        : 'Tier tertinggi tercapai'}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-background/60 border border-black/5 dark:border-white/10">
                    <motion.div
                      className={cn('h-full rounded-full bg-current', tier.text)}
                      initial={{ width: 0 }}
                      animate={{ width: `${nextTier ? tierProgress : 100}%` }}
                      transition={reduceMotion ? { duration: 0 } : { duration: 0.8, ease: 'easeOut', delay: 0.3 }}
                    />
                  </div>
                </div>
              </div>
              <XpRing pct={rewards.xpPct} className={tier.text} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeUp}>
          <Card className="rounded-2xl border border-border bg-card shadow-sm ring-1 ring-black/5 dark:ring-white/5 h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <FaIcon icon={faFire} size="sm" className="text-amber-500" />
                Streak Jurnal
              </CardTitle>
              <CardDescription className="text-xs">Hari libur & izin resmi tidak memutus streak</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-4xl font-extrabold tracking-tight text-amber-500 dark:text-amber-400">
                  {currentStreak}
                  <span className="text-sm font-semibold text-muted-foreground ml-1.5">hari</span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">beruntun saat ini</p>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted/40 border border-border px-3 py-2">
                <span className="text-xs font-medium text-muted-foreground">Rekor terbaik</span>
                <span className="text-sm font-extrabold text-foreground">{bestStreak} hari</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted/40 border border-border px-3 py-2">
                <span className="text-xs font-medium text-muted-foreground">Jurnal dikumpulkan</span>
                <span className="text-sm font-extrabold text-foreground">{stats.totalJournals}</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Grid 4 lencana */}
      <motion.div variants={fadeUp}>
        <Card className="rounded-2xl border border-border bg-card shadow-sm ring-1 ring-black/5 dark:ring-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <FaIcon icon={faCrown} size="sm" className="text-primary" />
              Lencana Pencapaian
            </CardTitle>
            <CardDescription className="text-xs">
              Naik tier dengan mengumpulkan XP dari jurnal harian & absensi tepat waktu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              {badges.map((badge) => (
                <motion.div
                  key={badge.tier.id}
                  initial={reduceMotion || !badge.unlocked ? false : { scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18 }}
                  className={cn(
                    'relative flex flex-col items-center gap-2 rounded-2xl border p-4 text-center transition-colors',
                    badge.unlocked
                      ? cn(badge.tier.tile, 'shadow-sm hover:shadow-md cursor-default')
                      : 'bg-muted/30 border-dashed border-border opacity-80',
                  )}
                >
                  <div
                    className={cn(
                      'flex h-14 w-14 items-center justify-center rounded-2xl border',
                      badge.unlocked ? cn(badge.tier.tile, badge.tier.text) : 'bg-muted text-muted-foreground',
                    )}
                  >
                    <FaIcon icon={badge.unlocked ? badge.tier.icon : faLock} className="!h-6 !w-6" />
                  </div>
                  <p className={cn('text-sm font-extrabold tracking-tight', badge.unlocked ? badge.tier.text : 'text-muted-foreground')}>
                    {badge.tier.name}
                  </p>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {badge.unlocked ? 'Terbuka' : badge.requirement}
                  </p>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Leaderboard */}
      <motion.div variants={fadeUp}>
        <Card className="rounded-2xl border border-border bg-card shadow-sm ring-1 ring-black/5 dark:ring-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold">Peringkat Kelas</CardTitle>
            <CardDescription className="text-xs">Persentase jurnal berdasarkan hari kerja efektif (tanpa hari libur)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLeaderboardLoading ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Memuat peringkat...</div>
            ) : !leaderboard || leaderboard.top.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Belum ada data peringkat.</div>
            ) : (
              <>
                {leaderboard.top.map((row) => {
                  const isMe = leaderboard.me?.studentId === row.studentId;
                  return (
                    <div
                      key={row.studentId}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border px-3 py-2.5',
                        isMe ? 'bg-primary/10 border-primary/30' : 'bg-muted/30 border-border',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                          row.rank === 1
                            ? 'bg-amber-400 text-amber-950'
                            : row.rank === 2
                              ? 'bg-slate-300 text-slate-800'
                              : row.rank === 3
                                ? 'bg-amber-600/80 text-white'
                                : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {row.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-foreground">
                          {row.fullName}
                          {isMe && <span className="ml-1.5 text-[10px] font-bold text-primary">(Anda)</span>}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{row.className}</p>
                      </div>
                      <span className="text-sm font-extrabold text-foreground">{row.rate}%</span>
                    </div>
                  );
                })}
                {leaderboard.me && !leaderboard.top.some(t => t.studentId === leaderboard.me!.studentId) && (
                  <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-extrabold text-primary">
                      {leaderboard.me.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground">
                        {leaderboard.me.fullName}
                        <span className="ml-1.5 text-[10px] font-bold text-primary">(Anda)</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">{leaderboard.me.className}</p>
                    </div>
                    <span className="text-sm font-extrabold text-foreground">{leaderboard.me.rate}%</span>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Hall of Fame — apresiasi murni dari sistem */}
      <motion.div variants={fadeUp}>
        <Card className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-50 via-card to-card shadow-sm ring-1 ring-black/5 dark:from-amber-950/20 dark:via-card dark:to-card dark:ring-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <FaIcon icon={faCrown} size="sm" className="text-amber-500" />
              Hall of Fame
            </CardTitle>
            <CardDescription className="text-xs">
              Siswa paling konsisten mengisi jurnal (tanpa hari libur) — Epic &ge;65% dan Legend &ge;85%
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLeaderboardLoading ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Memuat hall of fame...</div>
            ) : !leaderboard?.hallOfFame || leaderboard.hallOfFame.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Belum ada yang mencapai Epic. Jadilah yang pertama!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {leaderboard.hallOfFame.map((entry) => {
                  const isMe = leaderboard.me?.studentId === entry.studentId;
                  const isLegend = entry.tier === 'legend';
                  return (
                    <div
                      key={entry.studentId}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border px-3 py-2.5',
                        isLegend
                          ? 'bg-amber-400/10 border-amber-400/40'
                          : 'bg-violet-500/10 border-violet-500/30',
                        isMe && 'ring-2 ring-primary/40',
                      )}
                    >
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                          isLegend ? 'bg-amber-400/15 text-amber-500 border-amber-400/40' : 'bg-violet-500/15 text-violet-500 border-violet-500/30',
                        )}
                      >
                        <FaIcon icon={isLegend ? faCrown : faGem} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-foreground">
                          {entry.fullName}
                          {isMe && <span className="ml-1.5 text-[10px] font-bold text-primary">(Anda)</span>}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {entry.className} &bull; <span className="font-semibold">{isLegend ? 'Legend' : 'Epic'}</span>
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-foreground">{entry.rate}%</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
