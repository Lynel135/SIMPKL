-- ======================================================
-- SETUP SKEMA MONITORING PKL (SIMPKL)
-- ======================================================
-- Jalankan SQL ini di Supabase SQL Editor untuk menginisialisasi tabel-tabel baru.

-- 1. Pembuatan Tabel Jurusan
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Pembuatan Tabel Guru Pembimbing
CREATE TABLE IF NOT EXISTS public.teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Pembuatan Tabel Siswa
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Pembuatan Hubungan Guru Pembimbing & Siswa
CREATE TABLE IF NOT EXISTS public.teacher_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(teacher_id, student_id)
);

-- 5. Pembuatan Tabel Periode/Penugasan PKL Siswa
CREATE TABLE IF NOT EXISTS public.pkl_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Suspended')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Pembuatan Tabel Template Jurnal
CREATE TABLE IF NOT EXISTS public.journal_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Pembuatan Tabel Field di Template Jurnal
CREATE TABLE IF NOT EXISTS public.journal_template_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.journal_templates(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN ('Text', 'Textarea', 'Number', 'Date', 'Radio', 'Checkbox', 'Select', 'File Upload')),
  required BOOLEAN NOT NULL DEFAULT false,
  position INTEGER NOT NULL DEFAULT 0,
  timeline_title BOOLEAN NOT NULL DEFAULT false,
  options TEXT[] -- Untuk pilihan Radio, Checkbox, Select
);

-- 8. Pembuatan Tabel Entri Jurnal Siswa
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.journal_templates(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'leave', 'sick')),
  notes TEXT, -- Untuk alasan Izin/Sakit
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(student_id, entry_date)
);

-- 9. Pembuatan Tabel Jawaban Jurnal
CREATE TABLE IF NOT EXISTS public.journal_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  field_id UUID NOT NULL REFERENCES public.journal_template_fields(id) ON DELETE CASCADE,
  value TEXT, -- Menyimpan jawaban (string, array JSON untuk checkbox, URL file untuk upload)
  UNIQUE(entry_id, field_id)
);

-- 10. Pembuatan Tabel Kalender Libur Global
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  date DATE NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('National Holiday', 'School Holiday', 'Exam Day', 'School Event', 'Other')),
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ======================================================
-- SINKRONISASI OTOMATIS ROLE & ABSENSI (TRIGGERS)
-- ======================================================

-- Trigger untuk sync otomatis dari tabel users ke teachers / students berdasarkan role
CREATE OR REPLACE FUNCTION public.handle_user_role_sync()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'admin' THEN
    INSERT INTO public.teachers (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF NEW.role = 'student' THEN
    INSERT INTO public.students (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_user_role_sync
  AFTER INSERT OR UPDATE OF role ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_role_sync();

-- Trigger untuk sync otomatis dari jurnal ke tabel attendance
CREATE OR REPLACE FUNCTION public.sync_journal_to_attendance()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_status TEXT;
  v_time TIME;
BEGIN
  -- Mencegah infinite loop antara trigger attendance dan journal
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Ambil user_id (auth) siswa dari tabel students
  SELECT user_id INTO v_user_id FROM public.students WHERE id = NEW.student_id;
  
  -- Petakan status jurnal ke status absensi
  IF NEW.status = 'present' THEN
    v_status := 'on_time';
    v_time := NEW.created_at::TIME;
  ELSIF NEW.status = 'leave' THEN
    v_status := 'izin';
    v_time := NULL;
  ELSIF NEW.status = 'sick' THEN
    v_status := 'sakit';
    v_time := NULL;
  ELSE
    v_status := 'absent';
    v_time := NULL;
  END IF;

  -- Insert atau Update tabel attendance
  INSERT INTO public.attendance (student_id, date, status, check_in_time, reason, created_at, updated_at)
  VALUES (v_user_id, NEW.entry_date, v_status, v_time, NEW.notes, NEW.created_at, now())
  ON CONFLICT (student_id, date) DO UPDATE
  SET status = EXCLUDED.status,
      check_in_time = COALESCE(public.attendance.check_in_time, EXCLUDED.check_in_time),
      reason = EXCLUDED.reason,
      updated_at = now();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_journal_entry_sync_attendance
  AFTER INSERT OR UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.sync_journal_to_attendance();

-- Sinkronisasikan user yang sudah terdaftar di database sebelumnya
INSERT INTO public.teachers (user_id)
SELECT id FROM public.users WHERE role = 'admin'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.students (user_id)
SELECT id FROM public.users WHERE role = 'student'
ON CONFLICT (user_id) DO NOTHING;

-- ======================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ======================================================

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

-- Kebijakan untuk departments
CREATE POLICY "Allow view for all authenticated users" ON public.departments 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for super_admin" ON public.departments 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- Kebijakan untuk teachers
CREATE POLICY "Allow view for all authenticated users" ON public.teachers 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for super_admin" ON public.teachers 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- Kebijakan untuk students
CREATE POLICY "Allow view for own profile or admins/teachers" ON public.students 
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.get_user_role() IN ('admin', 'super_admin'));
CREATE POLICY "Allow write for super_admin" ON public.students 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- Kebijakan untuk teacher_students
CREATE POLICY "Allow view for all authenticated users" ON public.teacher_students 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for admins/super_admins" ON public.teacher_students 
  FOR ALL TO authenticated USING (public.get_user_role() IN ('admin', 'super_admin'));

-- Kebijakan untuk pkl_assignments
CREATE POLICY "Allow select for assigned students or teachers/admins" ON public.pkl_assignments 
  FOR SELECT TO authenticated USING (
    (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())) OR 
    public.get_user_role() IN ('admin', 'super_admin')
  );
CREATE POLICY "Allow write for teachers/admins/super_admins" ON public.pkl_assignments 
  FOR ALL TO authenticated USING (public.get_user_role() IN ('admin', 'super_admin'));

-- Kebijakan untuk journal_templates
CREATE POLICY "Allow select for all authenticated users" ON public.journal_templates 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for teachers/admins/super_admins" ON public.journal_templates 
  FOR ALL TO authenticated USING (public.get_user_role() IN ('admin', 'super_admin'));

-- Kebijakan untuk journal_template_fields
CREATE POLICY "Allow select for all authenticated users" ON public.journal_template_fields 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for teachers/admins/super_admins" ON public.journal_template_fields 
  FOR ALL TO authenticated USING (public.get_user_role() IN ('admin', 'super_admin'));

-- Kebijakan untuk journal_entries
CREATE POLICY "Allow select for own entries or teachers/admins" ON public.journal_entries 
  FOR SELECT TO authenticated USING (
    (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())) OR 
    public.get_user_role() IN ('admin', 'super_admin')
  );
CREATE POLICY "Allow insert for students" ON public.journal_entries 
  FOR INSERT TO authenticated WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));
CREATE POLICY "Allow update for own entries" ON public.journal_entries 
  FOR UPDATE TO authenticated USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));
CREATE POLICY "Allow all for super_admin" ON public.journal_entries 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- Kebijakan untuk journal_answers
CREATE POLICY "Allow select for own answers or teachers/admins" ON public.journal_answers 
  FOR SELECT TO authenticated USING (
    (entry_id IN (SELECT id FROM public.journal_entries WHERE student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()))) OR 
    public.get_user_role() IN ('admin', 'super_admin')
  );
CREATE POLICY "Allow insert for students" ON public.journal_answers 
  FOR INSERT TO authenticated WITH CHECK (entry_id IN (SELECT id FROM public.journal_entries WHERE student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())));
CREATE POLICY "Allow update for own answers" ON public.journal_answers 
  FOR UPDATE TO authenticated USING (entry_id IN (SELECT id FROM public.journal_entries WHERE student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())));
CREATE POLICY "Allow all for super_admin" ON public.journal_answers 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- Kebijakan untuk calendar_events
CREATE POLICY "Allow select for all authenticated users" ON public.calendar_events 
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for super_admin" ON public.calendar_events 
  FOR ALL TO authenticated USING (public.get_user_role() = 'super_admin');

-- ======================================================
-- INDEKS PERFORMA
-- ======================================================
CREATE INDEX IF NOT EXISTS idx_students_user_id ON public.students(user_id);
CREATE INDEX IF NOT EXISTS idx_teachers_user_id ON public.teachers(user_id);
CREATE INDEX IF NOT EXISTS idx_pkl_assignments_student_id ON public.pkl_assignments(student_id);
CREATE INDEX IF NOT EXISTS idx_journal_templates_teacher_id ON public.journal_templates(teacher_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_student_id ON public.journal_entries(student_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_entry_date ON public.journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_answers_entry_id ON public.journal_answers(entry_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_date ON public.calendar_events(date);
