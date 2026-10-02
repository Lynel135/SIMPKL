'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { MassAttendanceClient } from './client';
import { PageHeader } from '@/components/dashboard/page-header';
import { CatLoader } from '@/components/feedback/cat-loader';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Client-side rendering: data lokasi/siswa diambil langsung dari browser
 * (anon key + RLS) — server tidak melakukan query DB per request.
 */
export default function MassAttendancePage() {
  const [data, setData] = useState<{
    locations: { id: string; name: string }[];
    students: {
      id: string;
      user_id: string;
      location_id: string;
      full_name: string;
      nis: string;
      class: string;
    }[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [locationsRes, studentsRes] = await Promise.all([
          supabase.from('locations').select('id, name').order('name'),
          supabase.from('students').select(`
            id,
            user_id,
            users:user_id (
              location_id,
              full_name,
              nis,
              class
            )
          `),
        ]);

        if (locationsRes.error) throw locationsRes.error;
        if (studentsRes.error) throw studentsRes.error;
        if (cancelled) return;

        const students = (studentsRes.data || []).map((s: any) => ({
          id: s.id,
          user_id: s.user_id,
          location_id: s.users?.location_id,
          full_name: s.users?.full_name,
          nis: s.users?.nis,
          class: s.users?.class,
        }));

        setData({ locations: locationsRes.data || [], students });
      } catch (err: any) {
        console.error('Error loading mass attendance data:', err);
        if (!cancelled) setError(err.message || 'Gagal memuat data siswa.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Absen Massal" description="Tambahkan absensi untuk banyak siswa sekaligus berdasarkan tempat PKL dengan rentang tanggal" kicker="Administrasi" />

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : !data ? (
        <CatLoader label="Memuat data siswa..." fullScreen />
      ) : (
        <MassAttendanceClient locations={data.locations} students={data.students} />
      )}
    </div>
  );
}
