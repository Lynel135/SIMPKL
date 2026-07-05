-- ==========================================
-- SCRIPT LENGKAP RLS (ROW LEVEL SECURITY)
-- ==========================================

-- 1. Pastikan RLS Aktif untuk semua tabel utama
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkl_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_template_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- 2. Buat fungsi helper untuk mengambil role user
-- Fungsi ini menggunakan SECURITY DEFINER agar bisa membaca tabel users 
-- tanpa terblokir oleh RLS itu sendiri (mencegah infinite recursion).
CREATE OR REPLACE FUNCTION public.get_auth_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $XX
  SELECT role FROM public.users WHERE id = auth.uid();
$XX;

-- 3. Hapus semua policy lama agar tidak duplikat
DO $XX
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
    END LOOP;
END $XX;

-- ==========================================
-- POLICIES UNTUK TABEL: USERS
-- ==========================================
-- User bisa melihat dan mengubah datanya sendiri
CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Admin dan Super Admin bisa melihat semua user
CREATE POLICY "Admin can view all users" ON public.users FOR SELECT USING (get_auth_user_role() IN ('admin', 'super_admin'));
-- Super Admin bisa menambah/mengubah/menghapus semua user
CREATE POLICY "Super admin can manage users" ON public.users FOR ALL USING (get_auth_user_role() = 'super_admin');
CREATE POLICY "Admin can update students" ON public.users FOR UPDATE USING (get_auth_user_role() = 'admin');

-- ==========================================
-- POLICIES UNTUK TABEL: LOCATIONS
-- ==========================================
-- Semua user yang login bisa melihat lokasi
CREATE POLICY "Anyone can view locations" ON public.locations FOR SELECT USING (auth.role() = 'authenticated');
-- Hanya Admin & Super Admin yang bisa menambah, mengubah, menghapus lokasi
CREATE POLICY "Admins can insert locations" ON public.locations FOR INSERT WITH CHECK (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can update locations" ON public.locations FOR UPDATE USING (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can delete locations" ON public.locations FOR DELETE USING (get_auth_user_role() IN ('admin', 'super_admin'));

-- ==========================================
-- POLICIES UNTUK TABEL: ATTENDANCE
-- ==========================================
-- Siswa bisa melihat, menambah, mengubah absennya sendiri
CREATE POLICY "Students can view own attendance" ON public.attendance FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Students can insert own attendance" ON public.attendance FOR INSERT WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Students can update own attendance" ON public.attendance FOR UPDATE USING (auth.uid() = student_id);
-- Admin dan Super Admin bisa melihat dan mengelola semua absensi
CREATE POLICY "Admins can manage all attendance" ON public.attendance FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

-- ==========================================
-- POLICIES UNTUK TABEL: SETTINGS
-- ==========================================
CREATE POLICY "Anyone can view settings" ON public.settings FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Super admin can manage settings" ON public.settings FOR ALL USING (get_auth_user_role() = 'super_admin');

-- ==========================================
-- POLICIES UNTUK TABEL: MASTER DATA (DEPARTMENTS, EVENTS)
-- ==========================================
CREATE POLICY "Anyone can view master data" ON public.departments FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can manage departments" ON public.departments FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Anyone can view calendar" ON public.calendar_events FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can manage calendar" ON public.calendar_events FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

-- ==========================================
-- POLICIES UNTUK TABEL: TEACHERS & STUDENTS & ASSIGNMENTS
-- ==========================================
CREATE POLICY "Anyone can view academic data" ON public.teachers FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Anyone can view academic data 2" ON public.students FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Anyone can view academic data 3" ON public.teacher_students FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Anyone can view academic data 4" ON public.pkl_assignments FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage academic data" ON public.teachers FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can manage academic data 2" ON public.students FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can manage academic data 3" ON public.teacher_students FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can manage academic data 4" ON public.pkl_assignments FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

-- ==========================================
-- POLICIES UNTUK TABEL: JOURNAL (JURNAL PKL)
-- ==========================================
-- Template Jurnal: Semua bisa lihat, Admin/Guru bisa ubah
CREATE POLICY "Anyone can view journal templates" ON public.journal_templates FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Anyone can view journal template fields" ON public.journal_template_fields FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can manage journal templates" ON public.journal_templates FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admins can manage journal fields" ON public.journal_template_fields FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

-- Entri Jurnal: Siswa kelola punya sendiri, Admin/Guru lihat semua
-- Perlu join ke tabel students karena journal_entries menggunakan student_id (referensi ke tabel students, BUKAN users)
CREATE POLICY "Students can manage own journal entries" ON public.journal_entries 
  FOR ALL 
  USING (
    student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
  );
CREATE POLICY "Admins can manage all journal entries" ON public.journal_entries FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Students can manage own journal answers" ON public.journal_answers 
  FOR ALL 
  USING (
    entry_id IN (
      SELECT id FROM public.journal_entries 
      WHERE student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
    )
  );
CREATE POLICY "Admins can manage all journal answers" ON public.journal_answers FOR ALL USING (get_auth_user_role() IN ('admin', 'super_admin'));

