'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { CatLoader } from '@/components/feedback/cat-loader';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile, FaIcon } from '@/components/icons/brand-icon';
import { faTrophy } from '@fortawesome/free-solid-svg-icons';
import { getStudentByUserId, getStudentPKLAssignment, getStudentHeatmapData } from '@/lib/api-monitoring';
import { supabase } from '@/lib/supabase/client';
import type { Student, PKLAssignment, HeatmapDay } from '@/lib/types-monitoring';
import { useStudentRewards } from '@/hooks/use-student-rewards';
import { RewardsPanel, type LeaderboardData } from '@/components/dashboard/student/rewards-panel';
import { TierCelebration } from '@/components/dashboard/student/tier-celebration';
import { EmptyState } from '@/components/dashboard/empty-state';

export default function StudentRewardsPage() {
  const { user } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [assignment, setAssignment] = useState<PKLAssignment | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState(true);

  // Data dasar: heatmap penuh periode → kalkulasi reward retroaktif saat login
  useEffect(() => {
    async function load() {
      if (!user) return;
      try {
        const profile = await getStudentByUserId(user.id);
        if (profile) {
          setStudent(profile);
          const assign = await getStudentPKLAssignment(profile.id);
          if (assign) {
            setAssignment(assign);
            const hm = await getStudentHeatmapData(profile.id, user.id, assign.startDate, assign.endDate);
            setHeatmap(hm);
          }
        }
      } catch (err) {
        console.error('Error loading rewards data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [user]);

  // Reward dihitung client-side dari heatmap + attendance history
  const { rewards } = useStudentRewards({ userId: user?.id ?? '', heatmap, assignment });

  // Leaderboard lazy: dimuat setelah render utama
  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch('/api/v1/leaderboard', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const json = await res.json();
        if (!cancelled && json.status === 'success') {
          setLeaderboard({
            top: json.top ?? [],
            me: json.me ?? null,
            hallOfFame: json.hallOfFame ?? [],
          });
        }
      } catch (err) {
        console.error('Error loading leaderboard:', err);
      } finally {
        if (!cancelled) setIsLeaderboardLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoading]);

  if (isLoading || !student) {
    return <CatLoader label="Memuat reward & lencana..." fullScreen />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reward & Lencana"
        description="Kumpulkan XP dari jurnal dan absensi untuk naik tier"
        kicker="Pencapaian"
        icon={
          <IconTile tone="warning">
            <FaIcon icon={faTrophy} size="md" />
          </IconTile>
        }
      />

      {!assignment || !rewards ? (
        <EmptyState
          title="Periode PKL belum terdaftar"
          description="Reward bisa dikumpulkan setelah Anda ditugaskan ke instansi PKL oleh guru pembimbing."
        />
      ) : (
        <RewardsPanel
          rewards={rewards}
          studentName={student.fullName || user?.fullName || 'Siswa'}
          leaderboard={leaderboard}
          isLeaderboardLoading={isLeaderboardLoading}
        />
      )}

      <TierCelebration rewards={rewards} userId={user?.id ?? ''} />
    </div>
  );
}
