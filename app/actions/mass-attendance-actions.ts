'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { AttendanceStatus } from '@/lib/types';

export async function addMassAttendanceAction(
  locationId: string, 
  studentIds: string[], // these should be users.id (since attendance uses users.id)
  startDate: string, 
  endDate: string, 
  status: AttendanceStatus, 
  checkInTime: string | null = null,
  checkOutTime: string | null = null,
  reason: string = '-'
) {
  try {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start > end) {
      throw new Error('Tanggal mulai tidak boleh lebih dari tanggal akhir');
    }

    const dateList: string[] = [];
    let current = new Date(start);
    while (current <= end) {
      dateList.push(current.toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
    }

    const attendanceRecordsToUpsert: any[] = [];
    
    for (const date of dateList) {
      for (const studentId of studentIds) {
        attendanceRecordsToUpsert.push({
          student_id: studentId, // users.id
          date: date,
          status: status,
          check_in_time: status === 'on_time' || status === 'late' || status === 'no_checkout' ? checkInTime : null,
          check_out_time: status === 'on_time' || status === 'late' ? checkOutTime : null,
          reason: reason,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }
    }

    // Insert or update attendance using supabaseAdmin to bypass RLS
    const { error } = await supabaseAdmin
      .from('attendance')
      .upsert(attendanceRecordsToUpsert, {
        onConflict: 'student_id, date',
        ignoreDuplicates: false
      });

    if (error) {
      console.error('Error inserting mass attendance:', error);
      throw error;
    }

    return { success: true };
  } catch (err: any) {
    console.error('addMassAttendanceAction error:', err);
    return { success: false, error: err.message };
  }
}
