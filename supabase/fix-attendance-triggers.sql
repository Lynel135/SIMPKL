-- ==============================================================================
-- SKRIP PERBAIKAN TRIGGER ABSENSI & JURNAL (MENGHINDARI TIMEOUT & BUG STATUS)
-- ==============================================================================
-- Silakan COPY semua kode di bawah ini dan jalankan di SQL Editor Supabase Anda.

-- 1. Perbaikan Fungsi Penentu Status Absensi (Memperbaiki Izin/Sakit menjadi Alpa)
CREATE OR REPLACE FUNCTION public.determine_attendance_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Jika status sudah diatur sebagai izin/sakit/pending oleh aplikasi, JANGAN DIUBAH!
  IF NEW.status IN ('izin', 'sakit', 'pending_izin', 'pending_sakit', 'absent') THEN
    -- Biarkan status apa adanya, tidak perlu cek jam kedatangan
  ELSE
    -- Tentukan status berdasarkan jam kedatangan untuk absensi reguler
    IF NEW.check_in_time IS NULL THEN
      NEW.status := 'absent';
    ELSIF NEW.check_in_time <= '08:10'::TIME THEN
      NEW.status := 'on_time';
    ELSE
      NEW.status := 'late';
    END IF;
  END IF;

  -- Jika tidak ada jam pulang dan status bukan alpa/izin/sakit, set ke no_checkout
  IF NEW.check_out_time IS NULL AND NEW.status NOT IN ('absent', 'izin', 'sakit', 'pending_izin', 'pending_sakit') THEN
    NEW.status := 'no_checkout';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Pastikan triggernya terpasang dengan benar di tabel attendance
DROP TRIGGER IF EXISTS attendance_status_trigger ON public.attendance;
CREATE TRIGGER attendance_status_trigger
BEFORE INSERT OR UPDATE ON public.attendance
FOR EACH ROW
EXECUTE FUNCTION public.determine_attendance_status();


-- 2. Perbaikan Trigger Sinkronisasi: Absensi -> Jurnal (Mencegah Infinite Loop / Timeout)
CREATE OR REPLACE FUNCTION public.sync_attendance_to_journal()
RETURNS TRIGGER AS $$
DECLARE
  v_student_uuid UUID;
  v_teacher_uuid UUID;
  v_template_uuid UUID;
  v_journal_id UUID;
  v_student_id UUID;
  v_date DATE;
  v_status TEXT;
  v_reason TEXT;
  v_photo TEXT;
BEGIN
  -- Mencegah infinite loop antara trigger attendance dan journal
  IF pg_trigger_depth() > 1 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Tentukan variabel berdasarkan operasi
  IF TG_OP = 'DELETE' THEN
    v_student_id := OLD.student_id;
    v_date := OLD.date;
    v_status := OLD.status;
    v_reason := OLD.reason;
    v_photo := OLD.check_in_photo;
  ELSE
    v_student_id := NEW.student_id;
    v_date := NEW.date;
    v_status := NEW.status;
    v_reason := NEW.reason;
    v_photo := NEW.check_in_photo;
  END IF;

  -- Cari student_id (UUID) berdasarkan user_id di tabel attendance
  SELECT id INTO v_student_uuid FROM public.students WHERE user_id = v_student_id;
  IF v_student_uuid IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Jika status bukan izin/sakit, maka jurnal otomatis ini tidak berlaku / dihapus
  IF TG_OP = 'DELETE' OR v_status NOT IN ('izin', 'sakit', 'pending_izin', 'pending_sakit') THEN
    DELETE FROM public.journal_entries 
    WHERE student_id = v_student_uuid AND entry_date = v_date AND status IN ('leave', 'sick');
  ELSE
    -- Cari periode PKL aktif untuk guru pembimbing
    SELECT teacher_id INTO v_teacher_uuid FROM public.pkl_assignments 
    WHERE student_id = v_student_uuid AND status = 'Active' LIMIT 1;
    
    IF v_teacher_uuid IS NOT NULL THEN
      -- Cari template jurnal aktif
      SELECT id INTO v_template_uuid FROM public.journal_templates 
      WHERE teacher_id = v_teacher_uuid AND is_active = true LIMIT 1;
      
      IF v_template_uuid IS NOT NULL THEN
        -- Cek jurnal yang sudah ada di tanggal tersebut
        SELECT id INTO v_journal_id FROM public.journal_entries 
        WHERE student_id = v_student_uuid AND entry_date = v_date;
        
        -- Petakan ke status jurnal
        DECLARE
          v_journal_status TEXT := CASE 
            WHEN v_status IN ('sakit', 'pending_sakit') THEN 'sick' 
            ELSE 'leave' 
          END;
        BEGIN
          IF v_journal_id IS NULL THEN
            INSERT INTO public.journal_entries (student_id, template_id, entry_date, status, notes)
            VALUES (v_student_uuid, v_template_uuid, v_date, v_journal_status, v_reason)
            RETURNING id INTO v_journal_id;
            
            -- Jika ada foto lampiran, simpan sebagai jawaban jurnal (opsional)
            IF v_photo IS NOT NULL THEN
              DECLARE v_field_id UUID;
              BEGIN
                SELECT id INTO v_field_id FROM public.journal_template_fields 
                WHERE template_id = v_template_uuid AND field_type = 'File Upload' LIMIT 1;
                
                IF v_field_id IS NOT NULL THEN
                  INSERT INTO public.journal_answers (entry_id, field_id, value)
                  VALUES (v_journal_id, v_field_id, v_photo);
                END IF;
              END;
            END IF;
          ELSE
            UPDATE public.journal_entries
            SET status = v_journal_status, notes = v_reason
            WHERE id = v_journal_id;
          END IF;
        END;
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;


-- 3. Perbaikan Trigger Sinkronisasi: Jurnal -> Absensi (Mencegah Infinite Loop / Timeout)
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
