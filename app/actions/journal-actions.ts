'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export async function addMassJournalAction(
  locationId: string, 
  studentIds: string[], 
  startDate: string, 
  endDate: string, 
  status: 'present' | 'leave' | 'sick', 
  entryType: 'empty' | 'template_default',
  defaultText: string = '-'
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

    // 2. Ambil template aktif untuk masing-masing guru pembimbing
    const teacherIds = Array.from(new Set(assignments?.map(a => a.teacher_id).filter(Boolean)));
    
    const { data: templates, error: errTemp } = await supabaseAdmin
      .from('journal_templates')
      .select('id, teacher_id, journal_template_fields(id, field_type)')
      .in('teacher_id', teacherIds)
      .eq('is_active', true);

    if (errTemp) throw errTemp;

    // Buat map teacher -> template
    const teacherTemplateMap = new Map();
    templates?.forEach(t => {
      teacherTemplateMap.set(t.teacher_id, t);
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
          answersToInsert.push({
            entry_id: item.template.entryId,
            field_id: field.id,
            value: defaultText || '-'
          });
        }
      }

      if (answersToInsert.length > 0) {
        // Karena bisa sangat banyak, kita batch per 1000 insert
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
