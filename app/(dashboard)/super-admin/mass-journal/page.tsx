import { supabaseAdmin } from '@/lib/supabase/admin';
import { MassJournalClient } from './client';

export const dynamic = 'force-dynamic';

export default async function MassJournalPage() {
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
    
  // Fetch assignments to link students to teachers (for checking if they can have journals)
  const { data: assignments } = await supabaseAdmin
    .from('pkl_assignments')
    .select('student_id, teacher_id');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Entry Jurnal Massal</h2>
        <p className="text-muted-foreground mt-1">Tambahkan jurnal untuk banyak siswa sekaligus berdasarkan tempat PKL.</p>
      </div>

      <MassJournalClient 
        locations={locations || []} 
        students={students || []} 
        assignments={assignments || []} 
      />
    </div>
  );
}
