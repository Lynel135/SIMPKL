'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export async function addMassAttendanceAction(studentIds: string[], date: string, status: string, reason: string) {
  try {
    // 1. Ambil record yang sudah ada
    const { data: existing, error: errSelect } = await supabaseAdmin.from('attendance')
      .select('id, student_id')
      .in('student_id', studentIds)
      .eq('date', date);
      
    if (errSelect) throw new Error(errSelect.message);

    // Group by student_id untuk deteksi siapa yang sudah punya record
    const existingStudentIds = new Set((existing || []).map(e => e.student_id));
    const existingRecordIds = (existing || []).map(e => e.id);
    
    // 2. Update SEMUA record yang sudah ada (termasuk duplikat) menjadi status baru
    if (existingRecordIds.length > 0) {
      const { error: errUpdate } = await supabaseAdmin.from('attendance')
        .update({ status, reason })
        .in('id', existingRecordIds);
      if (errUpdate) throw new Error(errUpdate.message);
    }
    
    // 3. Insert record baru untuk siswa yang BELUM punya record pada tanggal tersebut
    const toInsert = studentIds
      .filter(id => !existingStudentIds.has(id))
      .map(id => ({
        student_id: id,
        date,
        status,
        reason
      }));
    
    if (toInsert.length > 0) {
      const { error: errInsert } = await supabaseAdmin.from('attendance').insert(toInsert);
      if (errInsert) throw new Error(errInsert.message);
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error in addMassAttendanceAction:', error);
    return { success: false, error: error.message || 'Gagal menandai absensi massal' };
  }
}
