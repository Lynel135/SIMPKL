-- ==============================================================================
-- SQL Migration: Sync Attendance (Leave/Sick) to Journal Entries Automatically
-- ==============================================================================
-- Jalankan skrip ini di SQL Editor Supabase Anda untuk menyinkronkan
-- ketidakhadiran (Izin / Sakit) dari Absensi langsung ke Jurnal Siswa.

CREATE OR REPLACE FUNCTION public.sync_attendance_to_journal()
RETURNS TRIGGER AS $$
DECLARE
  v_student_uuid UUID;
  v_teacher_uuid UUID;
  v_template_uuid UUID;
  v_journal_id UUID;
  v_status TEXT;
  v_student_id UUID;
  v_date DATE;
  v_reason TEXT;
  v_photo TEXT;
BEGIN
  -- Mencegah infinite loop antara trigger attendance dan journal
  IF pg_trigger_depth() > 1 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Tentukan variabel berdasarkan operasi
  IF TG_OP = 'DELETE' THEN
    v_status := OLD.status;
    v_student_id := OLD.student_id;
    v_date := OLD.date;
  ELSE
    v_status := NEW.status;
    v_student_id := NEW.student_id;
    v_date := NEW.date;
    v_reason := NEW.reason;
    v_photo := NEW.check_in_photo;
  END IF;

  -- 1. Cari student_id (UUID dari tabel public.students) berdasarkan user_id (student_id di tabel attendance)
  SELECT id INTO v_student_uuid FROM public.students WHERE user_id = v_student_id;
  IF v_student_uuid IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- 2. Jika operasi DELETE atau status absensi berubah di luar Izin/Sakit (misal Hadir atau Alpa)
  IF TG_OP = 'DELETE' OR v_status NOT IN ('izin', 'sakit', 'pending_izin', 'pending_sakit') THEN
    -- Hapus jurnal otomatis jika ada untuk tanggal tersebut
    DELETE FROM public.journal_entries 
    WHERE student_id = v_student_uuid AND entry_date = v_date AND status IN ('leave', 'sick');
  ELSE
    -- 3. Cari periode PKL aktif untuk mendapatkan guru pembimbing (teacher_id)
    SELECT teacher_id INTO v_teacher_uuid FROM public.pkl_assignments 
    WHERE student_id = v_student_uuid AND status = 'Active' LIMIT 1;
    
    IF v_teacher_uuid IS NOT NULL THEN
      -- Cari template aktif untuk guru pembimbing tersebut
      SELECT id INTO v_template_uuid FROM public.journal_templates 
      WHERE teacher_id = v_teacher_uuid AND is_active = true LIMIT 1;
      
      -- Fallback ke template apa saja milik guru tersebut
      IF v_template_uuid IS NULL THEN
        SELECT id INTO v_template_uuid FROM public.journal_templates 
        WHERE teacher_id = v_teacher_uuid LIMIT 1;
      END IF;
    END IF;

    -- Ultimate fallback ke template apa saja di database untuk memenuhi batasan NOT NULL
    IF v_template_uuid IS NULL THEN
      SELECT id INTO v_template_uuid FROM public.journal_templates LIMIT 1;
    END IF;

    IF v_template_uuid IS NOT NULL THEN
      -- Cek apakah sudah ada entri jurnal untuk siswa ini di tanggal tersebut
      SELECT id INTO v_journal_id FROM public.journal_entries 
      WHERE student_id = v_student_uuid AND entry_date = v_date;

      -- Bentuk data JSON untuk notes: {"reason": "alasan", "attachment": "url"}
      IF v_journal_id IS NULL THEN
        INSERT INTO public.journal_entries (student_id, template_id, entry_date, status, notes)
        VALUES (
          v_student_uuid, 
          v_template_uuid, 
          v_date, 
          CASE 
            WHEN v_status IN ('izin', 'pending_izin') THEN 'leave'::text
            WHEN v_status IN ('sakit', 'pending_sakit') THEN 'sick'::text
          END,
          json_build_object('reason', COALESCE(v_reason, ''), 'attachment', COALESCE(v_photo, ''))::text
        );
      ELSE
        UPDATE public.journal_entries
        SET 
          status = CASE 
            WHEN v_status IN ('izin', 'pending_izin') THEN 'leave'::text
            WHEN v_status IN ('sakit', 'pending_sakit') THEN 'sick'::text
          END,
          notes = json_build_object('reason', COALESCE(v_reason, ''), 'attachment', COALESCE(v_photo, ''))::text
        WHERE id = v_journal_id;
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Pasang Trigger
DROP TRIGGER IF EXISTS trigger_sync_attendance_to_journal ON public.attendance;

CREATE TRIGGER trigger_sync_attendance_to_journal
  AFTER INSERT OR UPDATE OR DELETE ON public.attendance
  FOR EACH ROW 
  EXECUTE FUNCTION public.sync_attendance_to_journal();

COMMENT ON TRIGGER trigger_sync_attendance_to_journal ON public.attendance
  IS 'Otomatis menyinkronkan status absen Izin/Sakit ke jurnal siswa untuk efisiensi entri data';
