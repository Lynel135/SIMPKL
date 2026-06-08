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
    reason: data.reason,
    createdAt: data.created_at,
  };
}

// User functions
export async function getAllUsers(): Promise<User[]> {
  const { data } = await supabase.from('users').select('*');
  return (data || []).map(mapUser);
}

export async function getUserById(id: string): Promise<User | null> {
  const { data } = await supabase.from('users').select('*').eq('id', id).single();
  return data ? mapUser(data) : null;
}

export async function getStudents(): Promise<User[]> {
  const { data } = await supabase.from('users').select('*').eq('role', 'student');
  return (data || []).map(mapUser);
}

export async function getAdmins(): Promise<User[]> {
  const { data } = await supabase.from('users').select('*').in('role', ['admin', 'super_admin']);
  return (data || []).map(mapUser);
}

export async function updateUser(id: string, updates: Partial<User>) {
  const mappedUpdates: any = {};
  if (updates.fullName !== undefined) mappedUpdates.full_name = updates.fullName;
  if (updates.locationId !== undefined) mappedUpdates.location_id = updates.locationId;
  if (updates.class !== undefined) mappedUpdates.class = updates.class;
  if (updates.nis !== undefined) mappedUpdates.nis = updates.nis;
  if (updates.supervisorId !== undefined) mappedUpdates.supervisor_id = updates.supervisorId;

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
  await supabase.from('locations').insert({
    name: location.name!,
    latitude: location.latitude!,
    longitude: location.longitude!,
    radius: location.radius,
    type: location.type,
    map_url: location.mapUrl,
  });
}

export async function updateLocation(id: string, updates: Partial<Location>) {
  const mapped: any = {};
  if (updates.name) mapped.name = updates.name;
  if (updates.latitude) mapped.latitude = updates.latitude;
  if (updates.longitude) mapped.longitude = updates.longitude;
  if (updates.mapUrl) mapped.map_url = updates.mapUrl;
  if (updates.radius) mapped.radius = updates.radius;
  if (updates.type) mapped.type = updates.type;

  await supabase.from('locations').update(mapped).eq('id', id);
}

export async function deleteLocation(id: string) {
  await supabase.from('locations').delete().eq('id', id);
}

// Attendance functions
export async function getAllAttendance(): Promise<Attendance[]> {
  const { data } = await supabase.from('attendance').select('*').order('date', { ascending: false });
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
    .select('*')
    .eq('student_id', studentId)
    .order('date', { ascending: false });
  return (data || []).map(mapAttendance);
}

export async function getAttendanceByDate(date: string): Promise<Attendance[]> {
  const { data } = await supabase.from('attendance').select('*').eq('date', date);
  return (data || []).map(mapAttendance);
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

  const { error } = await supabase.from('attendance').update(mapped).eq('id', id);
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
    // Hanya proses jika sudah jam 16:00 atau lebih waktu lokal
    if (now.getHours() < 16) return;

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // Ambil semua murid
    const students = await getStudents();
    if (!students.length) return;

    // Ambil absen hari ini
    const todayAttendance = await getAttendanceByDate(dateStr);
    const attendedStudentIds = new Set(todayAttendance.map(a => a.studentId));

    // Cari murid yang belum absen
    const missingStudents = students.filter(s => !attendedStudentIds.has(s.id));

    if (missingStudents.length === 0) return;

    // Untuk setiap murid yang belum absen, masukkan record alpha
    const recordsToInsert = missingStudents.map(student => ({
      student_id: student.id,
      date: dateStr,
      status: 'absent' as const,
      reason: 'Tidak melakukan check-in hingga batas waktu (Auto Alpha)',
    }));

    const { error } = await supabase.from('attendance').insert(recordsToInsert);
    if (error) {
      console.error("[AutoAlpha] Error auto-generating alpha records:", error);
    } else {
      console.log(`[AutoAlpha] Auto-generated alpha records for ${recordsToInsert.length} students.`);
    }
  } catch (err) {
    console.error("[AutoAlpha] Unexpected error:", err);
  }
}
