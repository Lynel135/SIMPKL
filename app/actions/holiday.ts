'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export async function addMassAttendanceAction(
  studentIds: string[], 
  startDate: string, 
  endDate: string, 
  status: string, 
  reason: string,
  checkInTime?: string,
  checkOutTime?: string
) {
  try {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Cegah infinite loop jika input salah
    if (start > end) {
      throw new Error('Tanggal mulai tidak boleh lebih dari tanggal akhir');
    }

    const dateList: string[] = [];
    let current = new Date(start);
    while (current <= end) {
      dateList.push(current.toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
    }

    // Lakukan operasi untuk setiap tanggal
    for (const date of dateList) {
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
        const updateData: any = { status, reason };
        if (checkInTime) updateData.check_in_time = checkInTime;
        if (checkOutTime) updateData.check_out_time = checkOutTime;

        const { error: errUpdate } = await supabaseAdmin.from('attendance')
          .update(updateData)
          .in('id', existingRecordIds);
        if (errUpdate) throw new Error(errUpdate.message);
      }
      
      // 3. Insert record baru untuk siswa yang BELUM punya record pada tanggal tersebut
      const toInsert = studentIds
        .filter(id => !existingStudentIds.has(id))
        .map(id => {
          const insertData: any = {
            student_id: id,
            date,
            status,
            reason
          };
          if (checkInTime) insertData.check_in_time = checkInTime;
          if (checkOutTime) insertData.check_out_time = checkOutTime;
          return insertData;
        });
      
      if (toInsert.length > 0) {
        const { error: errInsert } = await supabaseAdmin.from('attendance').insert(toInsert);
        if (errInsert) throw new Error(errInsert.message);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error in addMassAttendanceAction:', error);
    return { success: false, error: error.message || 'Gagal menandai absensi massal' };
  }
}
