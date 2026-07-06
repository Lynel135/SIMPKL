import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Read from .env.local
const env = fs.readFileSync('.env.local', 'utf8');
const lines = env.split('\n');
let supabaseUrl = '';
let supabaseKey = '';

for (const line of lines) {
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) supabaseUrl = line.split('=')[1].trim().replace(/"/g, '');
  if (line.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) supabaseKey = line.split('=')[1].trim().replace(/"/g, '');
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  console.log('Testing insert libur...');
  // Find a student
  const { data: students } = await supabase.from('students').select('id, user_id').limit(1);
  if (!students || students.length === 0) {
    console.log('No students found');
    return;
  }
  
  const studentId = students[0].id;
  const userId = students[0].user_id;
  console.log('Found student:', userId);
  
  // Try inserting libur
  const { data, error } = await supabase.from('attendance').insert({
    student_id: userId,
    date: '2026-12-30',
    status: 'libur',
    reason: 'Test libur enum'
  }).select();
  
  if (error) {
    console.error('INSERT ERROR:', error);
  } else {
    console.log('INSERT SUCCESS:', data);
    // Delete it
    await supabase.from('attendance').delete().eq('id', data[0].id);
  }
}

test();
