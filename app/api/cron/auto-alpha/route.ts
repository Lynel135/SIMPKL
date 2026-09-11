import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (
      process.env.CRON_SECRET &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const now = new Date();

    // Tentukan tanggal hari ini dan jam saat ini di Asia/Jakarta
    const datePart = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now);

    const hourPart = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      hour12: false
    }).format(now);

    const currentHour = parseInt(hourPart, 10);
    const todayStr = datePart;

    // Batas akhir pemrosesan alpa: jika lewat jam 16:00 WIB, proses sampai hari ini.
    // Jika sebelum jam 16:00 WIB, proses hanya sampai kemarin.
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(yesterday);

    const endBoundaryStr = currentHour >= 16 ? todayStr : yesterdayStr;

    // Fetch semua data menggunakan supabaseAdmin agar kebal RLS
    const [
      { data: allStudentsData },
      { data: monitoringStudentsData },
      { data: assignmentsData },
      { data: calendarEventsData },
      { data: allAttendanceData }
    ] = await Promise.all([
      supabaseAdmin.from('users').select('id, role').eq('role', 'student'),
      supabaseAdmin.from('students').select('id, user_id'),
      supabaseAdmin.from('pkl_assignments').select('student_id, status, start_date, end_date').eq('status', 'Active'),
      supabaseAdmin.from('calendar_events').select('date'),
      supabaseAdmin.from('attendance').select('student_id, date')
    ]);

    const allStudents = allStudentsData || [];
    const monitoringStudents = monitoringStudentsData || [];
    const assignments = assignmentsData || [];
    const calendarEvents = calendarEventsData || [];

    if (!allStudents.length) {
      return NextResponse.json({ success: true, message: 'Tidak ada siswa ditemukan.' });
    }

    // 1. Buat mapping userId -> studentId (students.id)
    const userIdToStudentIdMap = new Map<string, string>();
    monitoringStudents.forEach((ms: any) => {
      userIdToStudentIdMap.set(ms.user_id, ms.id);
    });

    // 2. Buat mapping studentId (students.id) -> PKLAssignment (aktif)
    const studentIdToAssignmentMap = new Map<string, any>();
    assignments.forEach((assign: any) => {
      studentIdToAssignmentMap.set(assign.student_id, assign);
    });

    // 3. Buat mapping userId -> Set tanggal yang sudah ada absensi (termasuk libur)
    const studentAttendanceDatesMap = new Map<string, Set<string>>();
    (allAttendanceData || []).forEach((att: any) => {
      if (!studentAttendanceDatesMap.has(att.student_id)) {
        studentAttendanceDatesMap.set(att.student_id, new Set());
      }
      studentAttendanceDatesMap.get(att.student_id)!.add(att.date);
    });

    // 4. Buat Set tanggal libur kalender
    const holidayDates = new Set(calendarEvents.map((e: any) => e.date));

    // Array penampung data alpa yang akan di-insert
    const recordsToInsert: any[] = [];

    const localFormatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    // Proses untuk setiap siswa
    allStudents.forEach((student: any) => {
      const studentId = userIdToStudentIdMap.get(student.id);
      if (!studentId) return; 

      const assignment = studentIdToAssignmentMap.get(studentId);
      if (!assignment) return; 

      const startDateStr = assignment.start_date;
      const endDateStr = assignment.end_date;

      const limitStr = endDateStr < endBoundaryStr ? endDateStr : endBoundaryStr;

      const currentIter = new Date(startDateStr + 'T00:00:00+07:00');
      const limitIter = new Date(limitStr + 'T00:00:00+07:00');

      const attendanceDates = studentAttendanceDatesMap.get(student.id) || new Set();

      while (currentIter <= limitIter) {
        const dateStr = localFormatter.format(currentIter);
        const [year, month, day] = dateStr.split('-').map(Number);
        const localDate = new Date(year, month - 1, day);
        const isWeekend = localDate.getDay() === 0 || localDate.getDay() === 6;

        const isHoliday = holidayDates.has(dateStr);
        const hasAttendance = attendanceDates.has(dateStr);

        if (!isWeekend && !isHoliday && !hasAttendance) {
          recordsToInsert.push({
            student_id: student.id,
            date: dateStr,
            status: 'absent',
            reason: 'Tidak melakukan check-in hingga batas waktu (Auto Alpha)',
          });
        }

        currentIter.setDate(currentIter.getDate() + 1);
      }
    });

    if (recordsToInsert.length === 0) {
      return NextResponse.json({ success: true, message: 'Tidak ada siswa baru yang alpa.' });
    }

    const { error } = await supabaseAdmin.from('attendance').insert(recordsToInsert);

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ success: true, message: `Berhasil generate ${recordsToInsert.length} data alpa.` });
  } catch (error: any) {
    console.error('Error processing auto-alpha cron:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
