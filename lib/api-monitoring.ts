import { supabase } from './supabase/client';
import { 
  Department, Teacher, Student, TeacherStudent, PKLAssignment,
  JournalTemplate, JournalField, JournalEntry, JournalAnswer, 
  CalendarEvent, HeatmapDay, HeatmapStatus, JournalEntryStatus,
  StudentProgressSummary
} from './types-monitoring';
import { Location } from './types';

export function parseJournalNotes(rawNotes: string | null | undefined): { notes: string; attachmentUrl?: string } {
  if (!rawNotes) return { notes: '' };
  const trimmed = rawNotes.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        notes: parsed.reason || '',
        attachmentUrl: parsed.attachment || undefined
      };
    } catch (e) {
      // Fallback
    }
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('blob:')) {
    return {
      notes: 'Dokumen lampiran',
      attachmentUrl: trimmed
    };
  }
  return { notes: rawNotes };
}

// ── DEPARTMENTS (JURUSAN) ───────────────────────────────────────────────────

export async function getDepartments(): Promise<Department[]> {
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .order('name');
  if (error) throw error;
  return (data || []).map(d => ({
    id: d.id,
    name: d.name,
    createdAt: d.created_at || ''
  }));
}

export async function addDepartment(name: string): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .insert({ name })
    .select()
    .single();
  if (error) throw error;
  return {
    id: data.id,
    name: data.name,
    createdAt: data.created_at || ''
  };
}

export async function updateDepartment(id: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('departments')
    .update({ name })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteDepartment(id: string): Promise<void> {
  const { error } = await supabase
    .from('departments')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

// ── TEACHERS (GURU PEMBIMBING) ──────────────────────────────────────────────

export async function getTeachers(): Promise<Teacher[]> {
  const { data, error } = await supabase
    .from('teachers')
    .select('*, users(id, full_name, email, nis, class), departments(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(t => ({
    id: t.id,
    userId: t.user_id,
    departmentId: t.department_id || undefined,
    createdAt: t.created_at || '',
    fullName: (t.users as any)?.full_name || 'Tanpa Nama',
    email: (t.users as any)?.email || '',
    departmentName: (t.departments as any)?.name || 'Tanpa Jurusan'
  }));
}

export async function addTeacher(userId: string, departmentId: string | null): Promise<void> {
  const { error } = await supabase
    .from('teachers')
    .insert({ user_id: userId, department_id: departmentId || null });
  if (error) throw error;
}

export async function updateTeacher(id: string, departmentId: string | null): Promise<void> {
  const { error } = await supabase
    .from('teachers')
    .update({ department_id: departmentId || null })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteTeacher(id: string): Promise<void> {
  const { error } = await supabase
    .from('teachers')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

// ── STUDENTS (SISWA) ────────────────────────────────────────────────────────

export async function getStudentsMonitoring(): Promise<Student[]> {
  const { data, error } = await supabase
    .from('students')
    .select('*, users(id, full_name, email, nis, class), departments(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(s => ({
    id: s.id,
    userId: s.user_id,
    departmentId: s.department_id || undefined,
    createdAt: s.created_at || '',
    fullName: (s.users as any)?.full_name || 'Tanpa Nama',
    email: (s.users as any)?.email || '',
    nis: (s.users as any)?.nis || '',
    class: (s.users as any)?.class || '',
    departmentName: (s.departments as any)?.name || 'Tanpa Jurusan'
  }));
}

export async function updateStudentDepartment(id: string, departmentId: string | null): Promise<void> {
  const { error } = await supabase
    .from('students')
    .update({ department_id: departmentId || null })
    .eq('id', id);
  if (error) throw error;
}

// ── RELATIONSHIP: TEACHER - STUDENT (GURU & SISWA BIMBINGAN) ──────────────────

export async function getTeacherStudents(teacherId: string): Promise<TeacherStudent[]> {
  const { data, error } = await supabase
    .from('teacher_students')
    .select('*, students(*, users(*, locations(*)))')
    .eq('teacher_id', teacherId);
  if (error) throw error;
  return (data || []).map(ts => {
    const studentUser = (ts.students as any)?.users;
    const location = studentUser?.locations;
    return {
      id: ts.id,
      teacherId: ts.teacher_id,
      studentId: ts.student_id,
      userId: (ts.students as any)?.user_id,
      createdAt: ts.created_at || '',
      studentName: studentUser?.full_name || 'Siswa',
      studentClass: studentUser?.class || '',
      studentNis: studentUser?.nis || '',
      locationId: location?.id || undefined,
      locationName: location?.name || undefined
    };
  });
}

export async function assignStudentToTeacher(teacherId: string, studentId: string): Promise<void> {
  const { error } = await supabase
    .from('teacher_students')
    .insert({ teacher_id: teacherId, student_id: studentId });
  if (error) throw error;
}

export async function removeStudentFromTeacher(teacherId: string, studentId: string): Promise<void> {
  const { error } = await supabase
    .from('teacher_students')
    .delete()
    .eq('teacher_id', teacherId)
    .eq('student_id', studentId);
  if (error) throw error;
}

export async function getAllTeacherStudents(): Promise<any[]> {
  const { data, error } = await supabase
    .from('teacher_students')
    .select('*');
  if (error) throw error;
  return data || [];
}

export async function assignStudentTeachers(studentId: string, teacherIds: string[]): Promise<void> {
  // Hapus relasi lama
  const { error: delErr } = await supabase
    .from('teacher_students')
    .delete()
    .eq('student_id', studentId);
  if (delErr) throw delErr;

  // Tambah relasi baru
  if (teacherIds && teacherIds.length > 0) {
    const toInsert = teacherIds.map(tId => ({
      student_id: studentId,
      teacher_id: tId
    }));
    const { error: insErr } = await supabase
      .from('teacher_students')
      .insert(toInsert);
    if (insErr) throw insErr;
  }
}

export interface StudentSupervisorMap {
  studentUserId: string;
  supervisorUserIds: string[];
}

export async function getStudentSupervisorsMapping(): Promise<StudentSupervisorMap[]> {
  const { data, error } = await supabase
    .from('teacher_students')
    .select('student_id, teacher_id, students(user_id), teachers(user_id)');
  if (error) throw error;

  const mapping: { [studentUserId: string]: Set<string> } = {};

  (data || []).forEach((item: any) => {
    const studentUserId = item.students?.user_id;
    const supervisorUserId = item.teachers?.user_id;
    if (studentUserId && supervisorUserId) {
      if (!mapping[studentUserId]) {
        mapping[studentUserId] = new Set();
      }
      mapping[studentUserId].add(supervisorUserId);
    }
  });

  return Object.keys(mapping).map(studentUserId => ({
    studentUserId,
    supervisorUserIds: Array.from(mapping[studentUserId])
  }));
}

export async function getStudentSupervisors(studentUserId: string): Promise<Teacher[]> {
  const { data: studentData, error: studentError } = await supabase
    .from('students')
    .select('id')
    .eq('user_id', studentUserId)
    .maybeSingle();
  if (studentError || !studentData) return [];
  
  const { data: rels, error: relsError } = await supabase
    .from('teacher_students')
    .select('teachers(id, user_id, users(full_name, email))')
    .eq('student_id', studentData.id);
  if (relsError) return [];

  return (rels || []).map((r: any) => ({
    id: r.teachers?.id,
    userId: r.teachers?.user_id,
    fullName: r.teachers?.users?.full_name || 'Tanpa Nama',
    email: r.teachers?.users?.email || '',
    createdAt: ''
  }));
}

export async function assignStudentSupervisorsByUserIds(studentUserId: string, supervisorUserIds: string[]): Promise<void> {
  const { data: studentData, error: studentError } = await supabase
    .from('students')
    .select('id')
    .eq('user_id', studentUserId)
    .maybeSingle();
  if (studentError) throw studentError;
  if (!studentData) throw new Error("Student not found");
  const studentId = studentData.id;

  const { error: delError } = await supabase
    .from('teacher_students')
    .delete()
    .eq('student_id', studentId);
  if (delError) throw delError;

  if (supervisorUserIds.length > 0) {
    const { data: teachersData, error: teachersError } = await supabase
      .from('teachers')
      .select('id')
      .in('user_id', supervisorUserIds);
    if (teachersError) throw teachersError;

    if (teachersData && teachersData.length > 0) {
      const toInsert = teachersData.map(t => ({
        student_id: studentId,
        teacher_id: t.id
      }));

      const { error: insError } = await supabase
        .from('teacher_students')
        .insert(toInsert);
      if (insError) throw insError;
    }
  }
}

// Ambil data Guru Pembimbing berdasarkan user_id (auth)
export async function getTeacherByUserId(userId: string): Promise<Teacher | null> {
  const { data, error } = await supabase
    .from('teachers')
    .select('*, users(id, full_name, email, nis, class), departments(name)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    userId: data.user_id,
    departmentId: data.department_id || undefined,
    createdAt: data.created_at || '',
    fullName: (data.users as any)?.full_name || 'Tanpa Nama',
    email: (data.users as any)?.email || '',
    departmentName: (data.departments as any)?.name || 'Tanpa Jurusan'
  };
}

// Ambil data Siswa berdasarkan user_id (auth)
export async function getStudentByUserId(userId: string): Promise<Student | null> {
  const { data, error } = await supabase
    .from('students')
    .select('*, users(id, full_name, email, nis, class), departments(name)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    userId: data.user_id,
    departmentId: data.department_id || undefined,
    createdAt: data.created_at || '',
    fullName: (data.users as any)?.full_name || 'Tanpa Nama',
    email: (data.users as any)?.email || '',
    nis: (data.users as any)?.nis || '',
    class: (data.users as any)?.class || '',
    departmentName: (data.departments as any)?.name || 'Tanpa Jurusan'
  };
}

// ── PKL ASSIGNMENTS (PERIODE PKL) ──────────────────────────────────────────

export async function getPKLAssignments(): Promise<PKLAssignment[]> {
  const { data, error } = await supabase
    .from('pkl_assignments')
    .select('*, students(*, users(id, full_name, nis, class)), teachers(*, users(id, full_name, email))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(a => ({
    id: a.id,
    studentId: a.student_id,
    teacherId: a.teacher_id,
    companyName: a.company_name,
    startDate: a.start_date,
    endDate: a.end_date,
    status: a.status as any,
    createdAt: a.created_at || '',
    updatedAt: a.updated_at || '',
    studentName: ((a.students as any)?.users as any)?.full_name || 'Siswa',
    teacherName: ((a.teachers as any)?.users as any)?.full_name || 'Guru',
    nis: ((a.students as any)?.users as any)?.nis || '',
    class: ((a.students as any)?.users as any)?.class || ''
  }));
}

export async function getPKLAssignmentsByTeacher(teacherId: string): Promise<PKLAssignment[]> {
  // 1. Ambil daftar student_id siswa bimbingan guru ini dari teacher_students
  const { data: studentMappings, error: mapErr } = await supabase
    .from('teacher_students')
    .select('student_id')
    .eq('teacher_id', teacherId);
  if (mapErr) throw mapErr;
  if (!studentMappings || studentMappings.length === 0) return [];

  const studentIds = studentMappings.map(m => m.student_id);

  // 2. Ambil penugasan PKL untuk siswa-siswa tersebut
  const { data, error } = await supabase
    .from('pkl_assignments')
    .select('*, students(*, users(id, full_name, nis, class)), teachers(*, users(id, full_name, email))')
    .in('student_id', studentIds)
    .order('created_at', { ascending: false });
  if (error) throw error;
  
  return (data || []).map(a => ({
    id: a.id,
    studentId: a.student_id,
    teacherId: a.teacher_id,
    companyName: a.company_name,
    startDate: a.start_date,
    endDate: a.end_date,
    status: a.status as any,
    createdAt: a.created_at || '',
    updatedAt: a.updated_at || '',
    studentName: ((a.students as any)?.users as any)?.full_name || 'Siswa',
    teacherName: ((a.teachers as any)?.users as any)?.full_name || 'Guru',
    nis: ((a.students as any)?.users as any)?.nis || '',
    class: ((a.students as any)?.users as any)?.class || ''
  }));
}

export async function getStudentPKLAssignment(studentId: string): Promise<PKLAssignment | null> {
  const { data, error } = await supabase
    .from('pkl_assignments')
    .select('*, students(*, users(id, full_name, nis, class)), teachers(*, users(id, full_name, email))')
    .eq('student_id', studentId)
    .limit(1);
  if (error) throw error;
  if (!data || data.length === 0) return null;
  const first = data[0];
  return {
    id: first.id,
    studentId: first.student_id,
    teacherId: first.teacher_id,
    companyName: first.company_name,
    startDate: first.start_date,
    endDate: first.end_date,
    status: first.status as any,
    createdAt: first.created_at || '',
    updatedAt: first.updated_at || '',
    studentName: ((first.students as any)?.users as any)?.full_name || 'Siswa',
    teacherName: ((first.teachers as any)?.users as any)?.full_name || 'Guru'
  };
}

export async function addPKLAssignment(
  studentId: string, 
  teacherId: string, 
  companyName: string, 
  startDate: string, 
  endDate: string,
  status: 'Active' | 'Completed' | 'Suspended' = 'Active'
): Promise<void> {
  const { error } = await supabase
    .from('pkl_assignments')
    .insert({
      student_id: studentId,
      teacher_id: teacherId,
      company_name: companyName,
      start_date: startDate,
      end_date: endDate,
      status: status
    });
  if (error) throw error;
}

export async function updatePKLAssignment(
  id: string, 
  updates: Partial<Omit<PKLAssignment, 'id' | 'studentId' | 'teacherId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const mapped: any = {};
  if (updates.companyName) mapped.company_name = updates.companyName;
  if (updates.startDate) mapped.start_date = updates.startDate;
  if (updates.endDate) mapped.end_date = updates.endDate;
  if (updates.status) mapped.status = updates.status;
  mapped.updated_at = new Date().toISOString();

  const { error } = await supabase
    .from('pkl_assignments')
    .update(mapped)
    .eq('id', id);
  if (error) throw error;
}

export async function deletePKLAssignment(id: string): Promise<void> {
  const { error } = await supabase
    .from('pkl_assignments')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

// ── DYNAMIC JOURNAL BUILDER & VERSIONING ────────────────────────────────────

// Ambil daftar lokasi PKL yang didampingi oleh Guru Pembimbing tersebut (berdasarkan lokasi siswa bimbingannya)
export async function getTeacherLocations(teacherId: string): Promise<Location[]> {
  // 1. Ambil siswa bimbingan guru ini dari teacher_students
  const { data: studentMappings, error: mapErr } = await supabase
    .from('teacher_students')
    .select('student_id')
    .eq('teacher_id', teacherId);
  if (mapErr) throw mapErr;
  if (!studentMappings || studentMappings.length === 0) return [];

  const studentIds = studentMappings.map(m => m.student_id);

  // 2. Ambil user_id dari students tersebut
  const { data: students, error: studErr } = await supabase
    .from('students')
    .select('user_id')
    .in('id', studentIds);
  if (studErr) throw studErr;
  if (!students || students.length === 0) return [];

  const userIds = students.map(s => s.user_id);

  // 3. Ambil location_id dari users tersebut
  const { data: users, error: userErr } = await supabase
    .from('users')
    .select('location_id')
    .in('id', userIds);
  if (userErr) throw userErr;
  
  const locationIds = users
    .map(u => u.location_id)
    .filter((locId): locId is string => !!locId);

  if (locationIds.length === 0) return [];

  // 4. Ambil detail lokasi unik
  const { data: locations, error: locErr } = await supabase
    .from('locations')
    .select('*')
    .in('id', Array.from(new Set(locationIds)));
  if (locErr) throw locErr;

  return (locations || []).map(l => ({
    id: l.id,
    name: l.name,
    latitude: Number(l.latitude),
    longitude: Number(l.longitude),
    radius: l.radius,
    mapUrl: l.map_url || undefined,
    type: l.type as any,
    createdAt: l.created_at || ''
  }));
}

export async function getTemplatesByTeacher(teacherId: string): Promise<JournalTemplate[]> {
  // Ambil templates guru beserta nama lokasinya (join)
  const { data, error } = await supabase
    .from('journal_templates')
    .select('*, journal_template_fields(*), locations(name)')
    .eq('teacher_id', teacherId)
    .order('version', { ascending: false });
  if (error) throw error;
  
  return (data || []).map(t => ({
    id: t.id,
    teacherId: t.teacher_id,
    locationId: t.location_id || undefined,
    locationName: (t.locations as any)?.name || 'Semua Lokasi',
    title: t.title,
    description: t.description || undefined,
    version: t.version,
    isActive: t.is_active,
    createdAt: t.created_at || '',
    fields: (t.journal_template_fields || []).map((f: any) => ({
      id: f.id,
      templateId: f.template_id,
      label: f.label,
      fieldType: f.field_type as any,
      required: f.required,
      position: f.position,
      timelineTitle: f.timeline_title,
      options: f.options || undefined
    })).sort((a: any, b: any) => a.position - b.position)
  }));
}

export async function getActiveTemplateByTeacher(teacherId: string): Promise<JournalTemplate | null> {
  // Fallback ke template aktif pertama tanpa location jika ada (backward compatibility)
  const { data, error } = await supabase
    .from('journal_templates')
    .select('*, journal_template_fields(*)')
    .eq('teacher_id', teacherId)
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  
  return {
    id: data.id,
    teacherId: data.teacher_id,
    locationId: data.location_id || undefined,
    title: data.title,
    description: data.description || undefined,
    version: data.version,
    isActive: data.is_active,
    createdAt: data.created_at || '',
    fields: (data.journal_template_fields || []).map((f: any) => ({
      id: f.id,
      templateId: f.template_id,
      label: f.label,
      fieldType: f.field_type as any,
      required: f.required,
      position: f.position,
      timelineTitle: f.timeline_title,
      options: f.options
    })).sort((a: any, b: any) => a.position - b.position)
  };
}

export async function getActiveTemplateByTeacherAndLocation(teacherId: string, locationId: string): Promise<JournalTemplate | null> {
  const { data, error } = await supabase
    .from('journal_templates')
    .select('*, journal_template_fields(*)')
    .eq('teacher_id', teacherId)
    .eq('location_id', locationId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    // Fallback: jika template lokasi tidak ditemukan, cari template aktif global guru tersebut
    return await getActiveTemplateByTeacher(teacherId);
  }
  
  return {
    id: data.id,
    teacherId: data.teacher_id,
    locationId: data.location_id || undefined,
    title: data.title,
    description: data.description || undefined,
    version: data.version,
    isActive: data.is_active,
    createdAt: data.created_at || '',
    fields: (data.journal_template_fields || []).map((f: any) => ({
      id: f.id,
      templateId: f.template_id,
      label: f.label,
      fieldType: f.field_type as any,
      required: f.required,
      position: f.position,
      timelineTitle: f.timeline_title,
      options: f.options
    })).sort((a: any, b: any) => a.position - b.position)
  };
}
export async function getActiveTemplateForStudent(studentId: string): Promise<JournalTemplate | null> {
  // 1. Ambil semua guru pembimbing siswa dari teacher_students dan pkl_assignments
  const { data: teacherStudents, error: tsError } = await supabase
    .from('teacher_students')
    .select('teacher_id')
    .eq('student_id', studentId);

  if (tsError) throw tsError;

  const { data: assignments, error: assError } = await supabase
    .from('pkl_assignments')
    .select('teacher_id')
    .eq('student_id', studentId);

  if (assError) throw assError;

  const list1 = teacherStudents ? teacherStudents.map(ts => ts.teacher_id) : [];
  const list2 = assignments ? assignments.map(a => a.teacher_id) : [];
  const teacherIds = Array.from(new Set([...list1, ...list2]));

  if (teacherIds.length === 0) return null;

  // 2. Ambil user_id dari students
  const { data: student, error: stdError } = await supabase
    .from('students')
    .select('user_id')
    .eq('id', studentId)
    .maybeSingle();

  if (stdError) throw stdError;
  if (!student) return null;

  // 3. Ambil location_id secara langsung dari tabel users
  const { data: userRecord, error: userError } = await supabase
    .from('users')
    .select('location_id')
    .eq('id', student.user_id)
    .maybeSingle();

  if (userError) throw userError;
  const locationId = userRecord?.location_id;

  // 3. Cari template aktif di journal_templates yang dimiliki oleh salah satu guru pembimbing untuk lokasi ini
  if (locationId) {
    const { data: templates, error: tempError } = await supabase
      .from('journal_templates')
      .select('*, journal_template_fields(*)')
      .in('teacher_id', teacherIds)
      .eq('location_id', locationId)
      .eq('is_active', true);

    if (tempError) throw tempError;

    if (templates && templates.length > 0) {
      const activeTemplate = templates[0];
      return {
        id: activeTemplate.id,
        teacherId: activeTemplate.teacher_id,
        locationId: activeTemplate.location_id || undefined,
        title: activeTemplate.title,
        description: activeTemplate.description || undefined,
        version: activeTemplate.version,
        isActive: activeTemplate.is_active,
        createdAt: activeTemplate.created_at || '',
        fields: (activeTemplate.journal_template_fields || []).map((f: any) => ({
          id: f.id,
          templateId: f.template_id,
          label: f.label,
          fieldType: f.field_type as any,
          required: f.required,
          position: f.position,
          timelineTitle: f.timeline_title,
          options: f.options
        })).sort((a: any, b: any) => a.position - b.position)
      };
    }
  }

  // Fallback: Cari template aktif global pertama dari pembimbing-pembimbing tersebut
  const { data: globalTemplates, error: globalError } = await supabase
    .from('journal_templates')
    .select('*, journal_template_fields(*)')
    .in('teacher_id', teacherIds)
    .eq('is_active', true);

  if (globalError) throw globalError;
  if (!globalTemplates || globalTemplates.length === 0) return null;

  // Pilih template pertama yang is_active = true
  const activeTemplate = globalTemplates[0];
  return {
    id: activeTemplate.id,
    teacherId: activeTemplate.teacher_id,
    locationId: activeTemplate.location_id || undefined,
    title: activeTemplate.title,
    description: activeTemplate.description || undefined,
    version: activeTemplate.version,
    isActive: activeTemplate.is_active,
    createdAt: activeTemplate.created_at || '',
    fields: (activeTemplate.journal_template_fields || []).map((f: any) => ({
      id: f.id,
      templateId: f.template_id,
      label: f.label,
      fieldType: f.field_type as any,
      required: f.required,
      position: f.position,
      timelineTitle: f.timeline_title,
      options: f.options
    })).sort((a: any, b: any) => a.position - b.position)
  };
}

/**
 * Menyimpan template baru sebagai versi terupdate untuk lokasi tertentu.
 * Langkah:
 * 1. Dapatkan versi saat ini dari template milik guru tersebut di lokasi tersebut.
 * 2. Nonaktifkan template guru saat ini untuk lokasi tersebut.
 * 3. Masukkan record template baru dengan versi + 1, location_id, dan is_active = true.
 * 4. Masukkan semua fields baru yang mengacu ke template baru.
 */
export async function saveAndActivateTemplate(
  teacherId: string,
  locationId: string,
  title: string,
  description: string,
  fields: Omit<JournalField, 'id' | 'templateId'>[]
): Promise<JournalTemplate> {
  // 1. Dapatkan semua template untuk melihat versi terbesar di lokasi PKL ini
  const { data: existing, error: getErr } = await supabase
    .from('journal_templates')
    .select('version')
    .eq('teacher_id', teacherId)
    .eq('location_id', locationId)
    .order('version', { ascending: false })
    .limit(1);
  if (getErr) throw getErr;

  const currentVersion = existing && existing.length > 0 ? existing[0].version : 0;
  const nextVersion = currentVersion + 1;

  // 2. Nonaktifkan template guru saat ini untuk lokasi tersebut
  const { error: deactivateErr } = await supabase
    .from('journal_templates')
    .update({ is_active: false })
    .eq('teacher_id', teacherId)
    .eq('location_id', locationId);
  if (deactivateErr) throw deactivateErr;

  // 3. Masukkan template baru dengan location_id
  const { data: newTemplate, error: insertTemplateErr } = await supabase
    .from('journal_templates')
    .insert({
      teacher_id: teacherId,
      location_id: locationId,
      title: title,
      description: description,
      version: nextVersion,
      is_active: true
    })
    .select()
    .single();
  if (insertTemplateErr) throw insertTemplateErr;

  // 4. Masukkan fields untuk template baru
  if (fields.length > 0) {
    const fieldsToInsert = fields.map((f, index) => ({
      template_id: newTemplate.id,
      label: f.label,
      field_type: f.fieldType,
      required: f.required,
      position: f.position ?? index,
      timeline_title: f.timelineTitle,
      options: f.options
    }));

    const { error: insertFieldsErr } = await supabase
      .from('journal_template_fields')
      .insert(fieldsToInsert);
    if (insertFieldsErr) throw insertFieldsErr;
  }

  return await getActiveTemplateByTeacherAndLocation(teacherId, locationId) as JournalTemplate;
}

// ── STUDENT JOURNAL SUBMISSIONS (SUBMIT JURNAL SISWA) ─────────────────────────

export async function getJournalEntriesForStudent(studentId: string, limit: number = 15, offset: number = 0): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*, journal_answers(*), journal_templates(title)')
    .eq('student_id', studentId)
    .order('entry_date', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  
  // Ambil user_id dari students untuk query tabel attendance
  const { data: stuMap } = await supabase.from('students').select('user_id').eq('id', studentId).single();
  let fallbackEntries: JournalEntry[] = [];

  if (stuMap?.user_id) {
    const { data: attData } = await supabase
      .from('attendance')
      .select('date, status, reason, created_at')
      .eq('student_id', stuMap.user_id)
      .in('status', ['izin', 'sakit', 'libur', 'pending_izin', 'pending_sakit']);
      
    if (attData) {
      fallbackEntries = attData.map(a => ({
        id: 'fallback-' + a.date,
        studentId: studentId,
        templateId: '',
        entryDate: a.date,
        status: ['izin', 'pending_izin'].includes(a.status ?? '') ? 'leave' : ['sakit', 'pending_sakit'].includes(a.status ?? '') ? 'sick' : 'leave',
        notes: a.reason || undefined,
        createdAt: a.created_at || '',
        answers: [],
        timelineText: (['izin', 'pending_izin'].includes(a.status ?? '') ? 'Izin (Absensi)' : ['sakit', 'pending_sakit'].includes(a.status ?? '') ? 'Sakit (Absensi)' : 'Libur') + (a.reason ? ': ' + a.reason : '')
      }));
    }
  }

  const dbEntries = (data || []).map(entry => {
    const parsedNotes = parseJournalNotes(entry.notes);
    return {
      id: entry.id,
      studentId: entry.student_id,
      templateId: entry.template_id,
      entryDate: entry.entry_date,
      status: entry.status as any,
      notes: parsedNotes.notes || undefined,
      attachmentUrl: parsedNotes.attachmentUrl || undefined,
      createdAt: entry.created_at || '',
      answers: (entry.journal_answers || []).map((a: any) => ({
        id: a.id,
        entryId: a.entry_id,
        fieldId: a.field_id,
        value: a.value || undefined
      }))
    };
  });
  
  // Gabungkan dan filter duplikat (jika sudah ada jurnal, jangan pakai fallback)
  const existingDates = new Set(dbEntries.map(e => e.entryDate));
  const filteredFallbacks = fallbackEntries.filter(f => !existingDates.has(f.entryDate));
  
  const combined = [...dbEntries, ...filteredFallbacks];
  combined.sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());
  
  // Paginasi di-handle di sini karena kita mencampur dua tabel
  // Namun untuk memastikan sesuai limit, kita potong array-nya
  // (Idealnya paginasi kompleks butuh pendekatan lain, tapi ini cukup untuk UI sekarang)
  return combined.slice(0, limit);
}

export async function getJournalEntryById(id: string): Promise<JournalEntry | null> {
  // Handle fallback IDs
  if (id.startsWith('fallback-')) {
    const dateStr = id.replace('fallback-', '');
    return {
      id: id,
      studentId: '',
      templateId: '',
      entryDate: dateStr,
      status: 'leave',
      notes: 'Detail tidak tersedia karena ini adalah entri otomatis dari absensi.',
      createdAt: new Date().toISOString(),
      studentName: 'Siswa',
      timelineText: 'Data Izin/Sakit dari Absensi',
      answers: []
    };
  }

  const { data, error } = await supabase
    .from('journal_entries')
    .select('*, journal_answers(*), students(*, users(id, full_name, nis, class)), journal_templates(*, journal_template_fields(*))')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const fieldsMap = new Map<string, any>((data.journal_templates as any)?.journal_template_fields?.map((f: any) => [f.id, f]) || []);
  let timelineText = '';

  const answers = (data.journal_answers || []).map((a: any) => {
    const field = fieldsMap.get(a.field_id);
    if (field?.timeline_title && a.value) {
      timelineText = a.value;
    }
    return {
      id: a.id,
      entryId: a.entry_id,
      fieldId: a.field_id,
      value: a.value || undefined,
      label: field?.label || '',
      fieldType: field?.field_type || 'Text'
    };
  });

  const parsedNotes = parseJournalNotes(data.notes);
  if (data.status === 'leave') timelineText = 'Izin: ' + parsedNotes.notes;
  else if (data.status === 'sick') timelineText = 'Sakit: ' + parsedNotes.notes;
  else if (!timelineText) timelineText = 'Mengisi Jurnal Harian';

  return {
    id: data.id,
    studentId: data.student_id,
    templateId: data.template_id,
    entryDate: data.entry_date,
    status: data.status as any,
    notes: parsedNotes.notes || undefined,
    attachmentUrl: parsedNotes.attachmentUrl || undefined,
    createdAt: data.created_at || '',
    studentName: ((data.students as any)?.users as any)?.full_name || 'Siswa',
    timelineText: timelineText,
    answers: answers
  };
}

export async function submitJournalEntry(
  studentId: string,
  templateId: string,
  entryDate: string,
  status: JournalEntryStatus,
  notes: string | null,
  answers: { fieldId: string; value: string }[]
): Promise<JournalEntry> {
  // Pengecekan apakah sudah ada jurnal untuk tanggal ini
  const { data: existing, error: chkErr } = await supabase
    .from('journal_entries')
    .select('id')
    .eq('student_id', studentId)
    .eq('entry_date', entryDate);
  if (chkErr) throw chkErr;
  if (existing && existing.length > 0) {
    throw new Error('Jurnal untuk tanggal ini sudah diisi.');
  }

  // Insert entri jurnal
  const { data: newEntry, error: insertEntryErr } = await supabase
    .from('journal_entries')
    .insert({
      student_id: studentId,
      template_id: templateId,
      entry_date: entryDate,
      status: status,
      notes: notes
    })
    .select()
    .single();

  if (insertEntryErr) throw insertEntryErr;

  // Insert jawaban-jawaban
  if (status === 'present' && answers.length > 0) {
    const answersToInsert = answers.map(ans => ({
      entry_id: newEntry.id,
      field_id: ans.fieldId,
      value: ans.value
    }));

    const { error: insertAnswersErr } = await supabase
      .from('journal_answers')
      .insert(answersToInsert);
    if (insertAnswersErr) throw insertAnswersErr;
  }

  return {
    id: newEntry.id,
    studentId: newEntry.student_id,
    templateId: newEntry.template_id,
    entryDate: newEntry.entry_date,
    status: newEntry.status as JournalEntryStatus,
    notes: newEntry.notes || undefined,
    createdAt: newEntry.created_at || ''
  };
}

// Upload file lampiran (untuk tipe field File Upload atau lampiran Izin/Sakit)
export async function uploadJournalFile(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `journal-attachments/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('simpkl-bucket') // Gantilah dengan nama bucket Supabase Anda
    .upload(filePath, file);

  if (uploadError) {
    // Jika bucket belum ada, mari buat default atau kembalikan error.
    // Kami bisa asumsikan file diubah jadi base64/URL object lokal demi demo/uji coba, 
    // namun demi sistem yang stabil kita return path CDN publik Supabase.
    throw uploadError;
  }

  const { data } = supabase.storage
    .from('simpkl-bucket')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// ── CALENDAR EVENTS (KALENDER LIBUR GLOBAL) ─────────────────────────────────

export async function getCalendarEvents(): Promise<CalendarEvent[]> {
  const { data, error } = await supabase
    .from('calendar_events')
    .select('*')
    .order('date', { ascending: true });
  if (error) throw error;
  return (data || []).map(e => ({
    id: e.id,
    title: e.title,
    date: e.date,
    type: e.type as any,
    description: e.description,
    createdAt: e.created_at || ''
  }));
}

export async function addCalendarEvent(
  title: string,
  date: string,
  type: CalendarEvent['type'],
  description: string | null
): Promise<void> {
  const { error } = await supabase
    .from('calendar_events')
    .insert({ title, date, type, description });
  if (error) throw error;
}

export interface CalendarEventRangeResult {
  inserted: number;
  skipped: number;
  total: number;
}

/**
 * Menambah hari libur global untuk rentang tanggal (inklusif).
 * Setiap tanggal disimpan sebagai satu baris `calendar_events`
 * karena kolom `date` bersifat UNIQUE. Tanggal yang sudah terdaftar
 * dilewati agar tidak memicu unique violation.
 */
export async function addCalendarEventRange(
  title: string,
  startDate: string,
  endDate: string,
  type: CalendarEvent['type'],
  description: string | null
): Promise<CalendarEventRangeResult> {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Rentang tanggal tidak valid.');
  }
  if (start > end) {
    throw new Error('Tanggal mulai tidak boleh lebih dari tanggal akhir.');
  }

  const dateList: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, '0');
    const day = String(cursor.getDate()).padStart(2, '0');
    dateList.push(`${year}-${month}-${day}`);
    cursor.setDate(cursor.getDate() + 1);
  }

  const { data: existing, error: checkErr } = await supabase
    .from('calendar_events')
    .select('date')
    .in('date', dateList);
  if (checkErr) throw checkErr;

  const existingDates = new Set((existing || []).map((e: any) => e.date));
  const newDates = dateList.filter((d) => !existingDates.has(d));

  if (newDates.length > 0) {
    const { error: insertErr } = await supabase
      .from('calendar_events')
      .insert(
        newDates.map((date) => ({ title, date, type, description }))
      );
    if (insertErr) throw insertErr;
  }

  return {
    inserted: newDates.length,
    skipped: dateList.length - newDates.length,
    total: dateList.length,
  };
}

export async function updateCalendarEvent(
  id: string,
  updates: Partial<Omit<CalendarEvent, 'id' | 'createdAt'>>
): Promise<void> {
  const mapped: any = {};
  if (updates.title) mapped.title = updates.title;
  if (updates.date) mapped.date = updates.date;
  if (updates.type) mapped.type = updates.type;
  if (updates.description !== undefined) mapped.description = updates.description;

  const { error } = await supabase
    .from('calendar_events')
    .update(mapped)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  const { error } = await supabase
    .from('calendar_events')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

// ── HEATMAP & TIMELINE CALCULATORS (LOGIK HEATMAP GITHUB-STYLE) ─────────────

/**
 * Membuat list data heatmap harian untuk siswa dari start_date s/d end_date
 */
export async function getStudentHeatmapData(
  studentId: string,
  userId: string,
  startDateStr: string,
  endDateStr: string
): Promise<HeatmapDay[]> {
  // Ambil semua jurnal siswa dalam range
  const { data: entries, error: entErr } = await supabase
    .from('journal_entries')
    .select('id, student_id, entry_date, status, notes, created_at')
    .eq('student_id', studentId)
    .gte('entry_date', startDateStr)
    .lte('entry_date', endDateStr);
  if (entErr) throw entErr;

  // Ambil data absensi manual (libur, izin, sakit) sebagai fallback jika jurnal tidak ada
  const { data: attendanceRecords, error: attErr } = await supabase
    .from('attendance')
    .select('date, status, reason')
    .eq('student_id', userId)
    .gte('date', startDateStr)
    .lte('date', endDateStr)
    .in('status', ['libur', 'izin', 'sakit', 'pending_izin', 'pending_sakit']);
  if (attErr) throw attErr;
  
  const attendanceFallbackMap = new Map(attendanceRecords?.map(a => [a.date, a]) || []);

  // Ambil semua kalender hari libur
  const calendarEvents = await getCalendarEvents();
  const eventsMap = new Map(calendarEvents.map(e => [e.date, e]));

  // Buat mapping jurnal berdasarkan tanggal
  const entriesMap = new Map<string, any>();
  (entries || []).forEach(entry => {
    // Tentukan timelineText
    let timelineText = '';


    const parsedNotes = parseJournalNotes(entry.notes);
    if (entry.status === 'leave') timelineText = 'Izin: ' + parsedNotes.notes;
    else if (entry.status === 'sick') timelineText = 'Sakit: ' + parsedNotes.notes;
    else if (!timelineText) timelineText = 'Jurnal terisi';

    entriesMap.set(entry.entry_date, {
      ...entry,
      notes: parsedNotes.notes || undefined,
      attachmentUrl: parsedNotes.attachmentUrl || undefined,
      timelineText
    });
  });

  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  const today = new Date();
  today.setHours(0,0,0,0);
  
  const heatmap: HeatmapDay[] = [];
  const curr = new Date(start);

  while (curr <= end) {
    const year = curr.getFullYear();
    const month = String(curr.getMonth() + 1).padStart(2, '0');
    const dayVal = String(curr.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${dayVal}`;

    const entry = entriesMap.get(dateKey);
    const event = eventsMap.get(dateKey);
    const attFallback = attendanceFallbackMap.get(dateKey);
    const dayOfWeek = curr.getDay(); // 0 = Sunday, 6 = Saturday
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isFuture = curr > today;

    let status: HeatmapStatus = 'GRAY';
    let timelineTextOverride = undefined;
    
    if (entry) {
      if (entry.status === 'present') status = 'GREEN';
      else if (entry.status === 'leave') status = 'YELLOW';
      else if (entry.status === 'sick') status = 'BLUE';
    } else if (attFallback && ['izin', 'pending_izin'].includes(attFallback.status ?? '')) {
      status = 'YELLOW';
      timelineTextOverride = 'Izin (Absensi): ' + (attFallback.reason || '');
    } else if (attFallback && ['sakit', 'pending_sakit'].includes(attFallback.status ?? '')) {
      status = 'BLUE';
      timelineTextOverride = 'Sakit (Absensi): ' + (attFallback.reason || '');
    } else {
      if (isFuture) {
        status = 'GRAY';
      } else if (event || (attFallback && attFallback.status === 'libur')) {
        status = 'GRAY'; // Hari libur global atau libur manual
      } else if (isWeekend) {
        status = 'GRAY'; // Akhir pekan opsional
      } else {
        status = 'RED'; // Alpa/Bolong (hari kerja wajib tanpa isi)
      }
    }

    heatmap.push({
      date: dateKey,
      status: status,
      entry: entry ? {
        id: entry.id,
        studentId: entry.student_id,
        templateId: entry.template_id,
        entryDate: entry.entry_date,
        status: entry.status as any,
        notes: entry.notes,
        attachmentUrl: entry.attachmentUrl,
        createdAt: entry.created_at || '',
        timelineText: entry.timelineText
      } : (timelineTextOverride ? {
        id: 'fallback-' + dateKey,
        studentId,
        templateId: '',
        entryDate: dateKey,
        status: status === 'YELLOW' ? 'leave' : 'sick',
        notes: attFallback?.reason ?? undefined,
        createdAt: new Date().toISOString(),
        timelineText: timelineTextOverride
      } : undefined),
      event: event,
      isOptionalWeekend: isWeekend
    });

    curr.setDate(curr.getDate() + 1);
  }

  return heatmap;
}

// ── GENERAL MONITORING & FEED ACTIVITIES FOR GURU ───────────────────────────

// StudentProgressSummary is imported from ./types-monitoring

export async function getTeacherMonitoringSummary(teacherId: string): Promise<StudentProgressSummary[]> {
  // Ambil siswa bimbingan guru
  const teacherStudents = await getTeacherStudents(teacherId);
  if (teacherStudents.length === 0) return [];

  // Ambil nama guru pembimbing
  let teacherName = '';
  try {
    const { data: teacherData } = await supabase
      .from('teachers')
      .select('*, users(full_name)')
      .eq('id', teacherId)
      .maybeSingle();
    if (teacherData) {
      teacherName = (teacherData.users as any)?.full_name || '';
    }
  } catch (err) {
    console.error('Error fetching teacher name:', err);
  }

  // Ambil periode PKL
  const assignments = await getPKLAssignmentsByTeacher(teacherId);
  const assignmentsMap = new Map(assignments.map(a => [a.studentId, a]));

  const summaryList: StudentProgressSummary[] = [];

  for (const ts of teacherStudents) {
    const assign = assignmentsMap.get(ts.studentId);
    if (!assign) continue; // Jika belum ada penugasan PKL, skip

    const heatmap = await getStudentHeatmapData(ts.studentId, ts.userId || ts.studentId, assign.startDate, assign.endDate);
    
    let completed = 0;
    let missing = 0;
    let leave = 0;
    let sick = 0;
    let totalObligated = 0;
    let lastDate = '';

    heatmap.forEach(day => {
      // Hanya hitung status untuk tanggal hingga HARI INI
      const dayDate = new Date(day.date);
      const today = new Date();
      today.setHours(0,0,0,0);
      if (dayDate > today) return;

      if (day.status === 'GREEN') {
        completed++;
        lastDate = day.date;
      } else if (day.status === 'RED') {
        missing++;
        totalObligated++;
      } else if (day.status === 'YELLOW') {
        leave++;
      } else if (day.status === 'BLUE') {
        sick++;
      } else if (day.status === 'GRAY') {
        // Weekend opsional terisi dihitung completed
        if (day.entry && day.entry.status === 'present') completed++;
      }
    });

    const totalDaysCount = completed + missing + leave + sick;
    const rate = totalDaysCount > 0 ? Math.round((completed / totalDaysCount) * 100) : 0;

    summaryList.push({
      id: ts.studentId,
      fullName: ts.studentName || '',
      nis: ts.studentNis || '',
      class: ts.studentClass || '',
      companyName: assign.companyName,
      startDate: assign.startDate,
      endDate: assign.endDate,
      totalDays: heatmap.length,
      completedDays: completed,
      missingDays: missing,
      leaveDays: leave,
      sickDays: sick,
      completionRate: rate,
      lastJournalDate: lastDate || undefined,
      teacherName: teacherName || undefined,
      heatmap: heatmap
    });
  }

  return summaryList;
}

// Mengambil feed 20 jurnal aktivitas terbaru dari siswa di bawah bimbingan guru
export async function getTeacherStudentsRecentJournals(teacherId: string): Promise<JournalEntry[]> {
  const tsList = await getTeacherStudents(teacherId);
  if (tsList.length === 0) return [];
  
  const studentIds = tsList.map(ts => ts.studentId);
  const userIds = tsList.map(ts => ts.userId).filter(Boolean) as string[];

  const { data: journalData, error: jErr } = await supabase
    .from('journal_entries')
    .select('*, students(*, users(id, full_name, nis, class)), journal_templates(journal_template_fields(*)), journal_answers(*)')
    .in('student_id', studentIds)
    .order('entry_date', { ascending: false })
    .limit(30);
  if (jErr) throw jErr;

  const { data: attData, error: aErr } = await supabase
    .from('attendance')
    .select('id, student_id, date, status, reason, created_at, users!inner(id, full_name, students(id))')
    .in('student_id', userIds)
    .in('status', ['izin', 'sakit'])
    .order('date', { ascending: false })
    .limit(30);
  if (aErr) throw aErr;

  const journals: JournalEntry[] = (journalData || []).map(entry => {
    let timelineText = '';
    const fields = (entry.journal_templates as any)?.journal_template_fields || [];
    const fieldsMap = new Map<string, any>(fields.map((f: any) => [f.id, f]));
    
    (entry.journal_answers || []).forEach((ans: any) => {
      const field = fieldsMap.get(ans.field_id);
      if (field?.timeline_title && ans.value) {
        timelineText = ans.value;
      }
    });

    const parsedNotes = parseJournalNotes(entry.notes);
    if (entry.status === 'leave') timelineText = 'Izin: ' + parsedNotes.notes;
    else if (entry.status === 'sick') timelineText = 'Sakit: ' + parsedNotes.notes;
    else if (!timelineText) timelineText = 'Jurnal harian dikirim';

    return {
      id: entry.id,
      studentId: entry.student_id,
      templateId: entry.template_id,
      entryDate: entry.entry_date,
      status: entry.status as any,
      notes: parsedNotes.notes || undefined,
      attachmentUrl: parsedNotes.attachmentUrl || undefined,
      createdAt: entry.created_at || '',
      studentName: ((entry.students as any)?.users as any)?.full_name || 'Siswa',
      timelineText
    };
  });

  const attendanceFallbacks: JournalEntry[] = (attData || []).map(att => {
    const studentId = (att.users as any)?.students?.id || '';
    const studentName = (att.users as any)?.full_name || 'Siswa';
    const status = att.status === 'izin' ? 'leave' : 'sick';
    const timelineText = (status === 'leave' ? 'Izin (Absensi): ' : 'Sakit (Absensi): ') + (att.reason || '-');
    
    return {
      id: att.id,
      studentId,
      templateId: '' as any,
      entryDate: att.date,
      status,
      notes: att.reason || undefined,
      createdAt: att.created_at || '',
      studentName,
      timelineText
    };
  });

  const combined = [...journals];
  const existingJournalKeys = new Set(journals.map(j => `${j.studentId}_${j.entryDate}`));

  attendanceFallbacks.forEach(att => {
    if (!existingJournalKeys.has(`${att.studentId}_${att.entryDate}`)) {
      combined.push(att);
    }
  });

  combined.sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());

  return combined.slice(0, 20);
}

// ── SUPER ADMIN DASHBOARD CALCULATOR ────────────────────────────────────────

export interface DepartmentSummary {
  id: string;
  name: string;
  teacherCount: number;
  studentCount: number;
  completionRate: number;
}

export interface SuperAdminStats {
  departmentCount: number;
  teacherCount: number;
  studentCount: number;
  eventCount: number;
  entryCount: number;
  departments: DepartmentSummary[];
}

export async function getSuperAdminDashboardStats(): Promise<SuperAdminStats> {
  const [deps, teachers, students, events, entries] = await Promise.all([
    supabase.from('departments').select('id', { count: 'exact', head: true }),
    supabase.from('teachers').select('id', { count: 'exact', head: true }),
    supabase.from('students').select('id', { count: 'exact', head: true }),
    supabase.from('calendar_events').select('id', { count: 'exact', head: true }),
    supabase.from('journal_entries').select('id', { count: 'exact', head: true }),
  ]);

  const { data: deptList } = await supabase.from('departments').select('id, name');
  const { data: teacherList } = await supabase.from('teachers').select('id, department_id');
  const { data: studentList } = await supabase.from('students').select('id, department_id');
  const { data: assignments } = await supabase.from('pkl_assignments').select('id, student_id, start_date, end_date');
  const { data: entryList } = await supabase.from('journal_entries').select('student_id, entry_date, status');

  const mappedDeps: DepartmentSummary[] = (deptList || []).map(d => {
    const depTeachers = (teacherList || []).filter(t => t.department_id === d.id);
    const depStudents = (studentList || []).filter(s => s.department_id === d.id);
    
    let totalCompletion = 0;
    let studentsWithAssignments = 0;
    
    depStudents.forEach(s => {
      const assign = (assignments || []).find(a => a.student_id === s.id);
      if (!assign) return;
      
      const sEntries = (entryList || []).filter(e => e.student_id === s.id && e.status === 'present');
      
      const start = new Date(assign.start_date);
      const end = new Date(assign.end_date);
      const today = new Date();
      today.setHours(0,0,0,0);
      const limit = today < end ? today : end;
      
      let totalDays = 0;
      let curr = new Date(start);
      while (curr <= limit) {
        totalDays++;
        curr.setDate(curr.getDate() + 1);
      }
      
      if (totalDays > 0) {
        const rate = Math.round((sEntries.length / totalDays) * 100);
        totalCompletion += rate;
        studentsWithAssignments++;
      }
    });
    
    const avgRate = studentsWithAssignments > 0 ? Math.round(totalCompletion / studentsWithAssignments) : 0;
    
    return {
      id: d.id,
      name: d.name,
      teacherCount: depTeachers.length,
      studentCount: depStudents.length,
      completionRate: avgRate
    };
  });

  return {
    departmentCount: deps.count || 0,
    teacherCount: teachers.count || 0,
    studentCount: students.count || 0,
    eventCount: events.count || 0,
    entryCount: entries.count || 0,
    departments: mappedDeps
  };
}
