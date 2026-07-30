import { supabaseAdmin } from '@/lib/supabase/admin';
import { MassJournalClient } from './client';

export const dynamic = 'force-dynamic';

export default async function MassJournalPage() {
  // Fetch locations
  const { data: locations } = await supabaseAdmin.from('locations').select('id, name').order('name');
  
  // Fetch students
  const { data: students } = await supabaseAdmin
    .from('students')
    .select('id, user_id, full_name, nis, class');
    
  // Fetch assignments to link students and locations
  const { data: assignments } = await supabaseAdmin
    .from('pkl_assignments')
    .select('student_id, location_id, teacher_id');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Entry Jurnal Massal</h2>
        <p className="text-gray-600 mt-1">Tambahkan jurnal untuk banyak siswa sekaligus berdasarkan tempat PKL.</p>
      </div>

      <MassJournalClient 
        locations={locations || []} 
        students={students || []} 
        assignments={assignments || []} 
      />
    </div>
  );
}
