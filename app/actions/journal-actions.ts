'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface LocationTemplateField {
  id: string;
  template_id: string;
  label: string;
  field_type: string;
  required: boolean;
  position: number;
  timeline_title: boolean;
  options?: string[] | null;
}

export interface LocationTemplateInfo {
  id: string;
  teacher_id: string;
  teacher_name?: string;
  location_id?: string | null;
  title: string;
  description?: string | null;
  version: number;
  is_active: boolean;
  fields: LocationTemplateField[];
}

/**
 * Mengambil template jurnal aktif yang sesuai dengan tempat PKL (locationId).
 * Dipakai oleh Super Admin saat entry jurnal massal agar dapat memunculkan form
 * pertanyaan template yang sesuai dengan tempat PKL tersebut.
 */
export async function getLocationTemplatesAction(locationId: string): Promise<{
  success: boolean;
  templates?: LocationTemplateInfo[];
  error?: string;
}> {
  try {
    if (!locationId) {
      return { success: false, error: 'Lokasi PKL wajib dipilih.' };
    }

    // 1. Ambil template aktif yang secara eksplisit terikat ke location_id ini
    const { data: directTemplates, error: dirErr } = await supabaseAdmin
      .from('journal_templates')
      .select('id, teacher_id, location_id, title, description, version, is_active, journal_template_fields(*), teachers(id, users(full_name))')
      .eq('location_id', locationId)
      .eq('is_active', true)
      .order('version', { ascending: false });

    if (dirErr) throw dirErr;

    // Jika sudah ada template yang terikat ke location_id, gunakan ini
    if (directTemplates && directTemplates.length > 0) {
      const mapped: LocationTemplateInfo[] = directTemplates.map((t: any) => ({
        id: t.id,
        teacher_id: t.teacher_id,
        teacher_name: (t.teachers as any)?.users?.full_name || 'Guru Pembimbing',
        location_id: t.location_id,
        title: t.title,
        description: t.description,
        version: t.version,
        is_active: t.is_active,
        fields: ((t.journal_template_fields || []) as any[])
          .map((f) => ({
            id: f.id,
            template_id: f.template_id,
            label: f.label,
            field_type: f.field_type,
            required: !!f.required,
            position: f.position ?? 0,
            timeline_title: !!f.timeline_title,
            options: f.options || null,
          }))
          .sort((a, b) => a.position - b.position),
      }));

      return { success: true, templates: mapped };
    }

    // 2. Fallback: jika belum ada template dengan location_id spesifik,
    // cari guru-guru dari siswa yang berada di lokasi ini, lalu ambil template aktif mereka
    const { data: studentsInLocation, error: studErr } = await supabaseAdmin
      .from('users')
      .select('id, students(id)')
      .eq('location_id', locationId);

    if (studErr) throw studErr;

    const studentIds = (studentsInLocation || [])
      .map((u: any) => u.students?.id)
      .filter(Boolean);

    if (studentIds.length > 0) {
      const { data: assignments } = await supabaseAdmin
        .from('pkl_assignments')
        .select('teacher_id')
        .in('student_id', studentIds);

      const teacherIds = Array.from(
        new Set((assignments || []).map((a: any) => a.teacher_id).filter(Boolean))
      );

      if (teacherIds.length > 0) {
        const { data: fallbackTemplates, error: fbErr } = await supabaseAdmin
          .from('journal_templates')
          .select('id, teacher_id, location_id, title, description, version, is_active, journal_template_fields(*), teachers(id, users(full_name))')
          .in('teacher_id', teacherIds)
          .eq('is_active', true)
          .order('version', { ascending: false });

        if (fbErr) throw fbErr;

        if (fallbackTemplates && fallbackTemplates.length > 0) {
          const mapped: LocationTemplateInfo[] = fallbackTemplates.map((t: any) => ({
            id: t.id,
            teacher_id: t.teacher_id,
            teacher_name: (t.teachers as any)?.users?.full_name || 'Guru Pembimbing',
            location_id: t.location_id,
            title: t.title,
            description: t.description,
            version: t.version,
            is_active: t.is_active,
            fields: ((t.journal_template_fields || []) as any[])
              .map((f) => ({
                id: f.id,
                template_id: f.template_id,
                label: f.label,
                field_type: f.field_type,
                required: !!f.required,
                position: f.position ?? 0,
                timeline_title: !!f.timeline_title,
                options: f.options || null,
              }))
              .sort((a, b) => a.position - b.position),
          }));

          return { success: true, templates: mapped };
        }
      }
    }

    return { success: true, templates: [] };
  } catch (error: any) {
    console.error('Error in getLocationTemplatesAction:', error);
    return { success: false, error: error.message || 'Gagal memuat template tempat PKL.' };
  }
}

export async function addMassJournalAction(
  locationId: string, 
  studentIds: string[], 
  startDate: string, 
  endDate: string, 
  status: 'present' | 'leave' | 'sick', 
  entryType: 'empty' | 'template_default',
  defaultText: string = '-',
  fieldValues: Record<string, string> = {}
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

    // 1. Ambil data guru pembimbing untuk siswa-siswa tersebut
    const { data: assignments, error: errAssign } = await supabaseAdmin
      .from('pkl_assignments')
      .select('student_id, teacher_id')
      .in('student_id', studentIds);

    if (errAssign) throw errAssign;

    // 2. Ambil template aktif untuk masing-masing guru pembimbing dengan memprioritaskan location_id
    const teacherIds = Array.from(new Set(assignments?.map(a => a.teacher_id).filter(Boolean)));
    
    const { data: templates, error: errTemp } = await supabaseAdmin
      .from('journal_templates')
      .select('id, teacher_id, location_id, journal_template_fields(id, field_type, label, required)')
      .in('teacher_id', teacherIds)
      .eq('is_active', true);

    if (errTemp) throw errTemp;

    // Buat map teacher -> template (prioritaskan template dengan location_id yang cocok)
    const teacherTemplateMap = new Map<string, any>();
    templates?.forEach(t => {
      const existing = teacherTemplateMap.get(t.teacher_id);
      if (!existing) {
        teacherTemplateMap.set(t.teacher_id, t);
      } else if (t.location_id === locationId) {
        // Timpa jika template ini spesifik untuk location_id yang dipilih
        teacherTemplateMap.set(t.teacher_id, t);
      }
    });

    const entriesToInsert: any[] = [];
    const entryDataList: { studentId: string, date: string, template: any }[] = [];

    // Loop untuk menyusun data yang akan di-insert ke journal_entries
    for (const studentId of studentIds) {
      const assignment = assignments?.find(a => a.student_id === studentId);
      if (!assignment || !assignment.teacher_id) continue; // Skip jika tidak punya guru

      const template = teacherTemplateMap.get(assignment.teacher_id);
      if (!template) continue; // Skip jika guru tidak punya template aktif

      for (const date of dateList) {
        // Cek apakah sudah ada jurnal di tanggal tersebut
        const { data: existing } = await supabaseAdmin
          .from('journal_entries')
          .select('id')
          .eq('student_id', studentId)
          .eq('entry_date', date)
          .maybeSingle();

        if (existing) continue; // Skip jika sudah ada

        const entryId = crypto.randomUUID();
        
        entriesToInsert.push({
          id: entryId,
          student_id: studentId,
          template_id: template.id,
          entry_date: date,
          status: status,
          notes: status !== 'present' ? `{"reason": "-"}` : null
        });

        if (entryType === 'template_default' && status === 'present') {
          entryDataList.push({ studentId, date, template: { ...template, entryId } });
        }
      }
    }

    // Insert journal_entries
    if (entriesToInsert.length > 0) {
      const { error: errInsert } = await supabaseAdmin.from('journal_entries').insert(entriesToInsert);
      if (errInsert) throw errInsert;
    }

    // Insert journal_answers jika diminta
    if (entryType === 'template_default' && entryDataList.length > 0) {
      const answersToInsert: any[] = [];
      for (const item of entryDataList) {
        const fields = item.template.journal_template_fields || [];
        for (const field of fields) {
          // Lewati field bertipe File Upload karena berkas tidak dapat diisi massal berupa teks
          if (field.field_type === 'File Upload') continue;

          // Ambil value spesifik field jika diisi oleh admin, fallback ke defaultText atau '-'
          const specificValue = fieldValues[field.id];
          const valToUse = specificValue !== undefined && specificValue.trim() !== ''
            ? specificValue.trim()
            : (defaultText?.trim() || '-');

          answersToInsert.push({
            entry_id: item.template.entryId,
            field_id: field.id,
            value: valToUse
          });
        }
      }

      if (answersToInsert.length > 0) {
        // Batch per 1000 insert
        const chunkSize = 1000;
        for (let i = 0; i < answersToInsert.length; i += chunkSize) {
          const chunk = answersToInsert.slice(i, i + chunkSize);
          const { error: errAns } = await supabaseAdmin.from('journal_answers').insert(chunk);
          if (errAns) throw errAns;
        }
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error in addMassJournalAction:', error);
    return { success: false, error: error.message || 'Gagal menambahkan jurnal massal' };
  }
}
