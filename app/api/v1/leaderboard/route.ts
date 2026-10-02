import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCurrentDateString } from '@/lib/helpers';

export const dynamic = 'force-dynamic';

/**
 * Leaderboard agregat untuk halaman reward siswa.
 * Hanya mengembalikan nama, kelas, dan completion rate (hari kerja efektif,
 * tanpa libur/weekend) — TIDAK mengekspos isi jurnal siapa pun.
 * Dipanggil hanya saat tab leaderboard dibuka.
 */
export async function GET(req: Request) {
  try {
    // ── Guard auth: verifikasi caller via anon client + Bearer token ──
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      '';
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ status: 'error', message: 'Server config missing' }, { status: 500 });
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
    }
    const authClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
    }

    const todayStr = getCurrentDateString();

    // ── Data agregat (4 query ringan, hanya kolom yang dibutuhkan) ──
    const [studentsRes, assignmentsRes, journalsRes, eventsRes] = await Promise.all([
      supabaseAdmin.from('students').select('id, user_id, users:user_id (full_name, class)'),
      supabaseAdmin
        .from('pkl_assignments')
        .select('student_id, start_date, end_date, status')
        .eq('status', 'Active'),
      supabaseAdmin.from('journal_entries').select('student_id, entry_date, status'),
      supabaseAdmin.from('calendar_events').select('date'),
    ]);

    if (studentsRes.error || assignmentsRes.error || journalsRes.error || eventsRes.error) {
      console.error('Leaderboard query error:', studentsRes.error, assignmentsRes.error, journalsRes.error, eventsRes.error);
      return NextResponse.json({ status: 'error', message: 'Gagal memuat leaderboard' }, { status: 500 });
    }

    const holidaySet = new Set((eventsRes.data || []).map(e => e.date));
    const assignmentByStudent = new Map<string, { start: string; end: string }>();
    for (const a of assignmentsRes.data || []) {
      if (!assignmentByStudent.has(a.student_id)) {
        assignmentByStudent.set(a.student_id, { start: a.start_date, end: a.end_date });
      }
    }

    // Present count per siswa
    const presentCount = new Map<string, number>();
    for (const j of journalsRes.data || []) {
      if (j.status === 'present') {
        presentCount.set(j.student_id, (presentCount.get(j.student_id) || 0) + 1);
      }
    }

    // Hari kerja efektif berjalan per siswa (tanpa weekend & hari libur)
    const effectiveElapsed = (start: string, end: string): number => {
      let count = 0;
      const cursor = new Date(start + 'T00:00:00');
      const endD = new Date(end + 'T00:00:00');
      const today = new Date(todayStr + 'T00:00:00');
      const limit = endD < today ? endD : today;
      while (cursor <= limit) {
        const dow = cursor.getDay();
        const iso = cursor.toISOString().slice(0, 10);
        if (dow !== 0 && dow !== 6 && !holidaySet.has(iso)) count++;
        cursor.setDate(cursor.getDate() + 1);
      }
      return count;
    };

    type Row = { studentId: string; fullName: string; className: string; rate: number };
    const rows: Row[] = [];

    for (const s of studentsRes.data || []) {
      const assign = assignmentByStudent.get(s.id);
      if (!assign) continue;
      const profile = Array.isArray(s.users) ? s.users[0] : s.users;
      const elapsed = effectiveElapsed(assign.start, assign.end);
      if (elapsed <= 0) continue;
      const rate = Math.min(100, Math.round(((presentCount.get(s.id) || 0) / elapsed) * 100));
      rows.push({
        studentId: s.id,
        fullName: profile?.full_name || 'Siswa',
        className: profile?.class || '—',
        rate,
      });
    }

    rows.sort((a, b) => b.rate - a.rate || a.fullName.localeCompare(b.fullName));
    const top = rows.slice(0, 10).map((r, i) => ({ rank: i + 1, ...r }));

    // Hall of Fame: peraih tier Epic/Legend berdasarkan konsistensi jurnal harian
    const hallOfFame = rows
      .filter(r => r.rate >= 65)
      .slice(0, 10)
      .map(r => ({
        studentId: r.studentId,
        fullName: r.fullName,
        className: r.className,
        rate: r.rate,
        tier: (r.rate >= 85 ? 'legend' : 'epic') as 'legend' | 'epic',
      }));

    const myStudentId = await findStudentId(user.id);
    const myIndex = myStudentId ? rows.findIndex(r => r.studentId === myStudentId) : -1;
    const me =
      myIndex >= 0
        ? { rank: myIndex + 1, ...rows[myIndex] }
        : null;

    return NextResponse.json({ status: 'success', top, me, hallOfFame }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: any) {
    console.error('Leaderboard API error:', error);
    return NextResponse.json({ status: 'error', message: error.message || 'Internal error' }, { status: 500 });
  }
}

async function findStudentId(userId: string): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from('students')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  return data?.id ?? null;
}
