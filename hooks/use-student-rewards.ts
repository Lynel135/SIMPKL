'use client';

import { useState, useEffect, useMemo } from 'react';
import type { HeatmapDay, PKLAssignment } from '@/lib/types-monitoring';
import type { Attendance } from '@/lib/types';
import { getStudentAttendanceHistory } from '@/lib/api';
import { getCurrentDateString } from '@/lib/helpers';
import { computeRewardState, type RewardState } from '@/lib/rewards';

interface UseStudentRewardsOptions {
  /** user.id (untuk fetch attendance history) */
  userId: string;
  /** Preload dari dashboard agar tidak fetch ulang heatmap/assignment */
  heatmap?: HeatmapDay[];
  assignment?: PKLAssignment | null;
  /** Aktifkan fetch attendance (default true) */
  enabled?: boolean;
}

export interface StudentRewardsResult {
  rewards: RewardState | null;
  isAttendanceLoading: boolean;
}

/**
 * Hook reward bersama: dipakai strip hero dashboard & halaman /student/rewards
 * agar angka XP/tier/streak selalu konsisten. Kalkulasi retroaktif dari
 * heatmap penuh + attendance history — dipanggil saat login/render pertama.
 */
export function useStudentRewards({
  userId,
  heatmap,
  assignment,
  enabled = true,
}: UseStudentRewardsOptions): StudentRewardsResult {
  const [attendance, setAttendance] = useState<Attendance[] | null>(null);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !userId) {
      setIsAttendanceLoading(false);
      return;
    }
    let cancelled = false;
    setIsAttendanceLoading(true);
    // getStudentAttendanceHistory menerima studentId — dipanggil oleh pemanggil
    // dengan id yang tepat (lihat resolveStudentId di bawah).
    (async () => {
      try {
        const history = await fetchAttendanceForUser(userId);
        if (!cancelled) setAttendance(history);
      } catch (err) {
        console.error('Error fetching attendance history for rewards:', err);
        if (!cancelled) setAttendance([]);
      } finally {
        if (!cancelled) setIsAttendanceLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, enabled]);

  const todayStr = getCurrentDateString();

  const rewards = useMemo(() => {
    if (!heatmap || !assignment) return null;
    return computeRewardState(heatmap, attendance, todayStr);
  }, [heatmap, assignment, attendance, todayStr]);

  return { rewards, isAttendanceLoading };
}

/**
 * Resolusi studentId dari userId lalu ambil riwayat absensinya.
 * (attendance ber-key student_id, bukan user_id.)
 */
async function fetchAttendanceForUser(userId: string): Promise<Attendance[]> {
  const { getStudentByUserId } = await import('@/lib/api-monitoring');
  const student = await getStudentByUserId(userId);
  if (!student) return [];
  return getStudentAttendanceHistory(student.id);
}
