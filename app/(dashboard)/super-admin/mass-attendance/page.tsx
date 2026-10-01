import { supabaseAdmin } from '@/lib/supabase/admin';
import { MassAttendanceClient } from './client';

export const dynamic = 'force-dynamic';

export default async function MassAttendancePage() {
  // Fetch locations
  const { data: locations } = await supabaseAdmin.from('locations').select('id, name').order('name');
  
  // Fetch students with their locations
  const { data: studentsRaw } = await supabaseAdmin
    .from('students')
    .select(`
      id, 
      user_id, 
      users:user_id ( 
        location_id,
        full_name,
        nis,
        class
      )
    `);

  // Flatten the students data
  const students = studentsRaw?.map((s: any) => ({
    id: s.id,
    user_id: s.user_id,
    location_id: s.users?.location_id,
    full_name: s.users?.full_name,
    nis: s.users?.nis,
    class: s.users?.class
  })) || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Absen Massal</h2>
        <p className="text-muted-foreground mt-1">Tambahkan absensi untuk banyak siswa sekaligus berdasarkan tempat PKL dengan rentang tanggal.</p>
      </div>

      <MassAttendanceClient 
        locations={locations || []} 
        students={students || []} 
      />
    </div>
  );
}
