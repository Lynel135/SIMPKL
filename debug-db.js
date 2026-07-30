require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function main() {
  console.log("Fetching students...");
  const { data: students, error: err1 } = await supabase.from('users').select('id, full_name').eq('role', 'student');
  if (err1) { console.error(err1); return; }
  
  const { data: allStudents } = await supabase.from('students').select('*');console.log("Students count:", students.length);
  
  const { data: att, error: err2 } = await supabase.from('attendance').select('*').in('status', ['izin', 'leave', 'sakit']);
  if (err2) { console.error(err2); return; }
  console.log("Attendance with izin/sakit:", att.length);
  
  const { data: journals, error: err3 } = await supabase.from('journal_entries').select('*').in('status', ['leave', 'sick']);
  if (err3) { console.error(err3); return; }
  console.log("Journals with leave/sick:", journals.length);
  
  // Find which attendance records DO NOT have a matching journal
  const missing = [];
  for (const a of att) {
    const { data: stuMap } = await supabase.from('students').select('id').eq('user_id', a.student_id).single();
    if (!stuMap) {
      missing.push({ att: a, reason: "No student mapping found" });
      continue;
    }
    
    const hasJournal = journals.find(j => j.student_id === stuMap.id && j.entry_date === a.date);
    if (!hasJournal) {
      missing.push({ att: a, stuId: stuMap.id });
    }
  }
  
  console.log("Missing journals for attendance:", missing.length);
  const { data: attToday } = await supabase.from('attendance').select('*').eq('date', '2026-07-30').in('status', ['izin', 'sakit', 'leave']);
  const { data: jrnToday } = await supabase.from('journal_entries').select('*').eq('entry_date', '2026-07-30').in('status', ['leave', 'sick']);
  
  const sample = attToday.find(a => {
    const stuMap = allStudents.find(s => s.user_id === a.student_id);
    return !jrnToday.find(j => j.student_id === stuMap?.id);
  });
  console.log("Sample missing today:", sample);
  if (sample) {
    const { data: res, error: err } = await supabase.from('attendance')
      .update({ reason: 'Test trigger ' + Date.now() })
      .eq('id', sample.id)
      .select();
    console.log("Update res:", res, err);
    
    // Check if journal exists now
    const { data: stuMap } = await supabase.from('students').select('id').eq('user_id', sample.student_id).single();
    const { data: tmpl } = await supabase.from('journal_templates').select('id').limit(1).single();
    console.log("Direct insert journal for", stuMap.id, "template", tmpl.id);
    const { data: insJrn, error: errJrn } = await supabase.from('journal_entries').insert({
      student_id: stuMap.id,
      template_id: tmpl.id,
      entry_date: '2026-07-30',
      status: 'leave',
      notes: JSON.stringify({ reason: 'Test direct insert' })
    }).select();
    console.log("Insert journal res:", insJrn, errJrn);
  }
}
main();
