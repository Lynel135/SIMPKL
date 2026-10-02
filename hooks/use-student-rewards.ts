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
  /**
   * Fetch sendiri heatmap + assignment bila tidak diberikan pemanggil
   * (dipakai halaman non-dashboard seperti Profil). Untuk student saja.
   */
  autoFetchData?: boolean;
}

export interface StudentRewardsResult {
  rewards: RewardState | null;
  isAttendanceLoading: boolean;
}

/**
 * Hook reward bersama: dipakai strip hero dashboard, halaman /student/rewards,
 * dan identitas tier di Profil — agar angka XP/tier/streak selalu konsisten.
 * Kalkulasi retroaktif dari heatmap penuh + attendance history.
 */
export function useStudentRewards({
  userId,
  heatmap,
  assignment,
  enabled = true,
  autoFetchData = false,
}: UseStudentRewardsOptions): StudentRewardsResult {
  const [fetchedHeatmap, setFetchedHeatmap] = useState<HeatmapDay[] | null>(null);
  const [fetchedAssignment, setFetchedAssignment] = useState<PKLAssignment | null>(null);
  const [attendance, setAttendance] = useState<Attendance[] | null>(null);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(enabled);

  const effectiveHeatmap = heatmap ?? fetchedHeatmap;
  const effectiveAssignment = assignment ?? fetchedAssignment;

  // Auto-fetch data dasar (hanya bila pemanggil tidak menyediakannya)
  useEffect(() => {
    if (!autoFetchData || heatmap || assignment !== undefined) {
      // Pemanggil menyediakan data (atau sengaja null) — tidak perlu fetch
      if (heatmap || assignment) setFetchedHeatmap(null);
      return;
    }
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const { getStudentByUserId, getStudentPKLAssignment, getStudentHeatmapData } =
          await import('@/lib/api-monitoring');
        const student = await getStudentByUserId(userId);
        if (!student || cancelled) return;
        const pklAssign = await getStudentPKLAssignment(student.id);
        if (cancelled) return;
        if (pklAssign) {
          const hm = await getStudentHeatmapData(student.id, userId, pklAssign.startDate, pklAssign.endDate);
          if (!cancelled) {
            setFetchedAssignment(pklAssign);
            setFetchedHeatmap(hm);
          }
        } else if (!cancelled) {
          setFetchedAssignment(null);
          setFetchedHeatmap([]);
        }
      } catch (err) {
        console.error('Error auto-fetching rewards base data:', err);
        if (!cancelled) {
          setFetchedAssignment(null);
          setFetchedHeatmap([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // assignment bisa bernilai null secara sah — bandingkan keberadaan prop, bukan nilai
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFetchData, userId, heatmap, assignment]);

  // Attendance history untuk bonus tepat waktu
  useEffect(() => {
    if (!enabled || !userId) {
      setIsAttendanceLoading(false);
      return;
    }
    let cancelled = false;
    setIsAttendanceLoading(true);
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
    if (!effectiveHeatmap || effectiveAssignment === undefined) return null;
    return computeRewardState(effectiveHeatmap, attendance, todayStr);
  }, [effectiveHeatmap, effectiveAssignment, attendance, todayStr]);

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
