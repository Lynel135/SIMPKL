import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

async function test() {
  const { data, error } = await supabaseAdmin.from('attendance').insert({
    student_id: '12345678-1234-1234-1234-123456789012', // this will fail foreign key, but we will see if enum fails first
    date: '2026-07-06',
    status: 'libur',
    reason: 'test'
  });
  console.log("Error:", error);
}

test();
