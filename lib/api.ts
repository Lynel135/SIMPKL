import { supabase } from './supabase/client';
import { User, Attendance, Location, AttendanceStatus } from './types';

// Mappers from Supabase snake_case to app's camelCase
function mapUser(data: any): User {
  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    role: data.role,
    nis: data.nis,
    class: data.class,
    locationId: data.location_id,
    supervisorId: data.supervisor_id,
    faceDescriptor: data.face_descriptor,
    isFlexible: data.is_flexible,
    customCheckInTime: data.custom_check_in_time,
    customCheckOutTime: data.custom_check_out_time,
    createdAt: data.created_at,
  };
}

function mapLocation(data: any): Location {
  return {
    id: data.id,
    name: data.name,
    latitude: data.latitude,
    longitude: data.longitude,
    radius: data.radius,
    mapUrl: data.map_url,
    type: data.type as any,
    customCheckInTime: data.custom_check_in_time,
    customCheckOutTime: data.custom_check_out_time,
    createdAt: data.created_at,
  };
}

function mapAttendance(data: any): Attendance {
  return {
    id: data.id,
    studentId: data.student_id,
    date: data.date,
    checkInTime: data.check_in_time,
    checkOutTime: data.check_out_time,
    checkInPhoto: data.check_in_photo,
    checkOutPhoto: data.check_out_photo,
    checkInLat: data.check_in_lat,
    checkInLng: data.check_in_lng,
    checkOutLat: data.check_out_lat,
    checkOutLng: data.check_out_lng,
    status: data.status,
    customStatusIn: data.custom_status_in,
    customStatusOut: data.custom_status_out,
    reason: data.reason,
    createdAt: data.created_at,
  };
}

// User functions
// Kolom ringan tanpa face_descriptor (hemat ~5-15 KB per siswa)
const USERS_LIGHT_COLUMNS = 'id, email, full_name, role, nis, class, location_id, supervisor_id, is_flexible, custom_check_in_time, custom_check_out_time, created_at';

export async function getAllUsers(): Promise<User[]> {
  const { data } = await supabase.from('users').select(USERS_LIGHT_COLUMNS);
  return (data || []).map(mapUser);
}

export async function getUserById(id: string): Promise<User | null> {
  const { data } = await supabase.from('users').select('*').eq('id', id).single();
  return data ? mapUser(data) : null;
}

export async function getStudents(): Promise<User[]> {
  const { data } = await supabase.from('users').select(USERS_LIGHT_COLUMNS).eq('role', 'student');
  return (data || []).map(mapUser);
}

// HEAD count — hanya mengembalikan angka, 0 bytes payload
export async function getStudentCount(): Promise<number> {
  const { count } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'student');
  return count ?? 0;
}

// Menghitung statistik absensi per tanggal dengan HEAD count paralel
export async function getAttendanceCountsByDate(date: string): Promise<{
  onTime: number; late: number; absent: number; izinSakit: number;
}> {
  const [onTimeRes, lateRes, absentRes, izinRes, sakitRes] = await Promise.all([
    supabase.from('attendance').select('*', { count: 'exact', head: true })
      .eq('date', date).eq('status', 'on_time'),
    supabase.from('attendance').select('*', { count: 'exact', head: true })
      .eq('date', date).eq('status', 'late'),
    supabase.from('attendance').select('*', { count: 'exact', head: true })
      .eq('date', date).eq('status', 'absent'),
    supabase.from('attendance').select('*', { count: 'exact', head: true })
      .eq('date', date).in('status', ['izin', 'pending_izin', 'libur']),
    supabase.from('attendance').select('*', { count: 'exact', head: true })
      .eq('date', date).in('status', ['sakit', 'pending_sakit']),
  ]);
  return {
    onTime: onTimeRes.count ?? 0,
    late: lateRes.count ?? 0,
    absent: absentRes.count ?? 0,
    izinSakit: (izinRes.count ?? 0) + (sakitRes.count ?? 0),
  };
}

export async function getAdmins(): Promise<User[]> {
  const { data } = await supabase.from('users').select(USERS_LIGHT_COLUMNS).in('role', ['admin', 'super_admin']);
  return (data || []).map(mapUser);
}

export async function updateUser(id: string, updates: Partial<User>) {
  const mappedUpdates: any = {};
  if (updates.fullName !== undefined) mappedUpdates.full_name = updates.fullName;
  if (updates.locationId !== undefined) mappedUpdates.location_id = updates.locationId;
  if (updates.class !== undefined) mappedUpdates.class = updates.class;
  if (updates.nis !== undefined) mappedUpdates.nis = updates.nis;
  if (updates.supervisorId !== undefined) mappedUpdates.supervisor_id = updates.supervisorId;
  if (updates.isFlexible !== undefined) mappedUpdates.is_flexible = updates.isFlexible;
  if (updates.customCheckInTime !== undefined) mappedUpdates.custom_check_in_time = updates.customCheckInTime;
  if (updates.customCheckOutTime !== undefined) mappedUpdates.custom_check_out_time = updates.customCheckOutTime;

  await supabase.from('users').update(mappedUpdates).eq('id', id);
}

export async function updateUserFaceDescriptor(userId: string, descriptor: number[] | number[][]) {
  const { error } = await supabase
    .from('users')
    .update({ face_descriptor: descriptor })
    .eq('id', userId);
  if (error) {
    throw new Error(`Failed to save face descriptor: ${error.message}`);
  }
}

// Location functions
export async function getAllLocations(): Promise<Location[]> {
  const { data } = await supabase.from('locations').select('*');
  return (data || []).map(mapLocation);
}

export async function getLocationById(id: string): Promise<Location | null> {
  const { data } = await supabase.from('locations').select('*').eq('id', id).single();
  return data ? mapLocation(data) : null;
}

export async function addLocation(location: Partial<Location>) {
  const { error } = await supabase.from('locations').insert({
    name: location.name!,
    // Untuk remote: kirim 0 sebagai sentinel (DB has NOT NULL constraint)
    // Nilai 0 tidak pernah digunakan karena validasi remote skip koordinat
    latitude: location.latitude ?? 0,
    longitude: location.longitude ?? 0,
    radius: location.radius ?? 0,
    type: location.type,
    map_url: location.mapUrl ?? null,
    custom_check_in_time: location.customCheckInTime ?? null,
    custom_check_out_time: location.customCheckOutTime ?? null,
  }).select();
  if (error) throw new Error(error.message);
}

export async function updateLocation(id: string, updates: Partial<Location>) {
  const mapped: any = {};
  if (updates.name !== undefined) mapped.name = updates.name;
  // Untuk remote: kirim 0 sebagai sentinel (DB has NOT NULL constraint)
  if ('latitude' in updates) mapped.latitude = updates.latitude ?? 0;
  if ('longitude' in updates) mapped.longitude = updates.longitude ?? 0;
  if (updates.mapUrl !== undefined) mapped.map_url = updates.mapUrl ?? null;
  if ('radius' in updates) mapped.radius = updates.radius ?? 0;
  if (updates.type !== undefined) mapped.type = updates.type;
  if (updates.customCheckInTime !== undefined) mapped.custom_check_in_time = updates.customCheckInTime;
  if (updates.customCheckOutTime !== undefined) mapped.custom_check_out_time = updates.customCheckOutTime;

  const { error } = await supabase.from('locations').update(mapped).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteLocation(id: string) {
  const { error } = await supabase.from('locations').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ── Attendance functions ────────────────────────────────────────────────────
// Kolom ringan tanpa foto — hemat egress
const ATTENDANCE_LIGHT_COLUMNS = 'id, student_id, date, check_in_time, check_out_time, status, custom_status_in, custom_status_out, reason, created_at';

export async function getAllAttendance(): Promise<Attendance[]> {
  const { data } = await supabase
    .from('attendance')
    .select(ATTENDANCE_LIGHT_COLUMNS)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(0, 19);
  return (data || []).map(mapAttendance);
}

export async function getAttendanceByStudentAndDate(
  studentId: string,
  date: string
): Promise<Attendance | null> {
  const { data } = await supabase
    .from('attendance')
    .select('*')
    .eq('student_id', studentId)
    .eq('date', date)
    .single();
  return data ? mapAttendance(data) : null;
}

export async function getStudentAttendanceHistory(studentId: string): Promise<Attendance[]> {
  const { data } = await supabase
    .from('attendance')
    .select(ATTENDANCE_LIGHT_COLUMNS)
    .eq('student_id', studentId)
    .order('date', { ascending: false });
  return (data || []).map(mapAttendance);
}

export async function getAttendanceByDate(date: string): Promise<Attendance[]> {
  const { data } = await supabase
    .from('attendance')
    .select(ATTENDANCE_LIGHT_COLUMNS)
    .eq('date', date)
    .order('created_at', { ascending: false });
  return (data || []).map(mapAttendance);
}

export async function getAttendanceByDateRange(startDate: string, endDate: string): Promise<Attendance[]> {
  const { data } = await supabase
    .from('attendance')
    .select(ATTENDANCE_LIGHT_COLUMNS)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  return (data || []).map(mapAttendance);
}

// Fetch foto on-demand — dipanggil saat user klik tombol "Lihat Foto"
export async function getAttendancePhotos(attendanceId: string): Promise<{
  checkInPhoto: string | null; checkOutPhoto: string | null;
}> {
  const { data } = await supabase
    .from('attendance')
    .select('check_in_photo, check_out_photo')
    .eq('id', attendanceId)
    .single();
  return {
    checkInPhoto: data?.check_in_photo ?? null,
    checkOutPhoto: data?.check_out_photo ?? null,
  };
}

export async function cleanupPreviousMonthPhotos(cutoffDate: string): Promise<void> {
  const { error } = await supabase
    .from('attendance')
    .update({ check_in_photo: null, check_out_photo: null })
    .lt('date', cutoffDate);
    
  if (error) {
    console.error("Failed to clean up old photos:", error);
    throw new Error(error.message);
  }
}

export async function addManualHoliday(studentIds: string[], date: string, reason: string) {
  // Untuk setiap siswa, update SEMUA record yang ada pada tanggal tersebut menjadi libur
  // atau insert baru jika belum ada.
  const { data: existing } = await supabase.from('attendance')
    .select('id, student_id')
    .in('student_id', studentIds)
    .eq('date', date);
    
  // Group by student_id untuk deteksi siapa yang sudah punya record
  const existingStudentIds = new Set((existing || []).map(e => e.student_id));
  const existingRecordIds = (existing || []).map(e => e.id);
  
  // 1. Update SEMUA record yang sudah ada (termasuk duplikat) menjadi libur
  if (existingRecordIds.length > 0) {
    const { error: err2 } = await supabase.from('attendance')
      .update({ status: 'libur', reason })
      .in('id', existingRecordIds);
    if (err2) throw new Error(err2.message);
  }
  
  // 2. Insert record baru untuk siswa yang BELUM punya record pada tanggal tersebut
  const toInsert = studentIds
    .filter(id => !existingStudentIds.has(id))
    .map(id => ({
      student_id: id,
      date,
      status: 'libur',
      reason
    }));
  
  if (toInsert.length > 0) {
    const { error: err1 } = await supabase.from('attendance').insert(toInsert);
    if (err1) throw new Error(err1.message);
  }
}


export async function addAttendance(attendance: Partial<Attendance>) {
  const { error } = await supabase.from('attendance').insert({
    student_id: attendance.studentId!,
    date: attendance.date!,
    check_in_time: attendance.checkInTime,
    check_in_lat: attendance.checkInLat,
    check_in_lng: attendance.checkInLng,
    check_in_photo: attendance.checkInPhoto,
    check_out_time: attendance.checkOutTime,
    check_out_lat: attendance.checkOutLat,
    check_out_lng: attendance.checkOutLng,
    check_out_photo: attendance.checkOutPhoto,
    status: attendance.status,
    reason: attendance.reason,
  });
  if (error) {
    console.error(error);
    throw new Error(error.message);
  }
}

export async function updateAttendance(id: string, updates: Partial<Attendance>) {
  const mapped: any = {};
  if (updates.checkInTime !== undefined) mapped.check_in_time = updates.checkInTime;
  if (updates.checkInLat !== undefined) mapped.check_in_lat = updates.checkInLat;
  if (updates.checkInLng !== undefined) mapped.check_in_lng = updates.checkInLng;
  if (updates.checkInPhoto !== undefined) mapped.check_in_photo = updates.checkInPhoto;
  if (updates.checkOutTime !== undefined) mapped.check_out_time = updates.checkOutTime;
  if (updates.checkOutLat !== undefined) mapped.check_out_lat = updates.checkOutLat;
  if (updates.checkOutLng !== undefined) mapped.check_out_lng = updates.checkOutLng;
  if (updates.checkOutPhoto !== undefined) mapped.check_out_photo = updates.checkOutPhoto;
  if (updates.status !== undefined) mapped.status = updates.status;
  if (updates.reason !== undefined) mapped.reason = updates.reason;
  if (updates.customStatusIn !== undefined) mapped.custom_status_in = updates.customStatusIn;
  if (updates.customStatusOut !== undefined) mapped.custom_status_out = updates.customStatusOut;

  const { error } = await supabase.from('attendance').update(mapped).eq('id', id);
  if (error) {
    console.error(error);
    throw new Error(error.message);
  }
}

export async function updateAttendanceBulk(ids: string[], updates: Partial<Attendance>) {
  const mapped: any = {};
  if (updates.customStatusIn !== undefined) mapped.custom_status_in = updates.customStatusIn;
  if (updates.customStatusOut !== undefined) mapped.custom_status_out = updates.customStatusOut;

  const { error } = await supabase.from('attendance').update(mapped).in('id', ids);
  if (error) {
    console.error(error);
    throw new Error(error.message);
  }
}

// Settings functions
export async function getSetting(key: string): Promise<string | null> {
  const { data } = await supabase.from('settings').select('value').eq('key', key).single();
  return data ? data.value : null;
}

export async function updateSetting(key: string, value: string) {
  const { error } = await supabase.from('settings').upsert({ key, value });
  if (error) console.error(error);
}

// Leave Approval functions
export async function approveLeave(attendanceId: string, status: string) {
  // status should be 'izin' or 'sakit'
  const { error } = await supabase.from('attendance').update({ status }).eq('id', attendanceId);
  if (error) throw new Error(`Gagal menyetujui izin: ${error.message}`);
}

export async function rejectLeave(attendanceId: string) {
  // Set status to absent when rejected
  const { error } = await supabase.from('attendance').update({ status: 'absent' }).eq('id', attendanceId);
  if (error) throw new Error(`Gagal menolak izin: ${error.message}`);
}

// Auto Alpha Generator
export async function processAutoAlpha() {
  try {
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

    // Load dynamic imports to avoid circular dependency
    const { getPKLAssignments, getCalendarEvents, getStudentsMonitoring } = await import('./api-monitoring');

    const [allStudents, monitoringStudents, assignments, calendarEvents, allAttendanceData] = await Promise.all([
      getStudents(),
      getStudentsMonitoring(),
      getPKLAssignments(),
      getCalendarEvents(),
      supabase.from('attendance').select('student_id, date')
    ]);

    if (!allStudents.length) return;

    // 1. Buat mapping userId -> studentId (students.id)
    const userIdToStudentIdMap = new Map<string, string>();
    monitoringStudents.forEach(ms => {
      userIdToStudentIdMap.set(ms.userId, ms.id);
    });

    // 2. Buat mapping studentId (students.id) -> PKLAssignment (aktif)
    const studentIdToAssignmentMap = new Map<string, any>();
    assignments.forEach(assign => {
      if (assign.status === 'Active') {
        studentIdToAssignmentMap.set(assign.studentId, assign);
      }
    });

    // 3. Buat mapping userId -> Set tanggal yang sudah ada absensi (termasuk libur)
    // Termasuk SEMUA status agar auto-alpha tidak menimpa record libur
    const studentAttendanceDatesMap = new Map<string, Set<string>>();
    (allAttendanceData.data || []).forEach(att => {
      if (!studentAttendanceDatesMap.has(att.student_id)) {
        studentAttendanceDatesMap.set(att.student_id, new Set());
      }
      studentAttendanceDatesMap.get(att.student_id)!.add(att.date);
    });

    // 4. Buat Set tanggal libur kalender
    const holidayDates = new Set(calendarEvents.map(e => e.date));

    // Array penampung data alpa yang akan di-insert
    const recordsToInsert: any[] = [];

    const localFormatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    // Proses untuk setiap siswa
    allStudents.forEach(student => {
      const studentId = userIdToStudentIdMap.get(student.id);
      if (!studentId) return; // Siswa belum tersinkronisasi di tabel students

      const assignment = studentIdToAssignmentMap.get(studentId);
      if (!assignment) return; // Siswa tidak memiliki periode PKL aktif

      const startDateStr = assignment.startDate;
      const endDateStr = assignment.endDate;

      // Batas akhir bagi siswa ini adalah yang terkecil antara endDate dan endBoundaryStr
      const limitStr = endDateStr < endBoundaryStr ? endDateStr : endBoundaryStr;

      // Jalankan iterasi dari startDateStr hingga limitStr
      const currentIter = new Date(startDateStr + 'T00:00:00+07:00');
      const limitIter = new Date(limitStr + 'T00:00:00+07:00');

      const attendanceDates = studentAttendanceDatesMap.get(student.id) || new Set();

      while (currentIter <= limitIter) {
        const dateStr = localFormatter.format(currentIter);
        const [year, month, day] = dateStr.split('-').map(Number);
        const localDate = new Date(year, month - 1, day);
        const isWeekend = localDate.getDay() === 0 || localDate.getDay() === 6;

        // Skip jika hari libur, akhir pekan, atau sudah ada catatan absensi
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

        // Increment day by 1
        currentIter.setDate(currentIter.getDate() + 1);
      }
    });

    if (recordsToInsert.length === 0) {
      console.log('[AutoAlpha] Tidak ada siswa baru yang alpa untuk masa lalu.');
      return;
    }

    // Insert records ke Supabase
    // Tidak ada duplikat karena sudah di-filter oleh hasAttendance check di atas
    const { error } = await supabase
      .from('attendance')
      .insert(recordsToInsert);

    if (error) {
      console.error("[AutoAlpha] Error inserting past alpha records:", error);
    } else {
      console.log(`[AutoAlpha] Berhasil generate ${recordsToInsert.length} data alpa otomatis untuk seluruh siswa.`);
    }

  } catch (err) {
    console.error("[AutoAlpha] Terjadi kesalahan dalam pemrosesan auto-alpha:", err);
  }
}
