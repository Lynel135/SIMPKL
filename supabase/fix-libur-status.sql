-- 1. Tambahkan 'libur' ke dalam CHECK constraint tabel attendance
ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_status_check;
ALTER TABLE public.attendance ADD CONSTRAINT attendance_status_check 
  CHECK (status = ANY (ARRAY['on_time'::text, 'late'::text, 'absent'::text, 'no_checkout'::text, 'izin'::text, 'sakit'::text, 'pending_izin'::text, 'pending_sakit'::text, 'libur'::text]));

-- 2. Perbarui trigger determine_attendance_status agar tidak me-reset 'libur' menjadi 'absent'
CREATE OR REPLACE FUNCTION public.determine_attendance_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Jika status sudah diatur sebagai izin/sakit/pending/libur, jangan lakukan overwrite
  IF NEW.status IN ('izin', 'sakit', 'pending_izin', 'pending_sakit', 'libur') THEN
    RETURN NEW;
  END IF;

  -- Jika reject (set ke absent), jangan overwrite
  IF NEW.status = 'absent' AND (OLD.status IN ('pending_izin', 'pending_sakit', 'izin', 'sakit', 'libur') OR OLD.status IS NULL) THEN
    RETURN NEW;
  END IF;

  -- Determine status based on check-in time
  IF NEW.check_in_time IS NULL THEN
    NEW.status := 'absent';
  ELSIF NEW.check_in_time <= '08:00'::TIME THEN
    NEW.status := 'on_time';
  ELSE
    NEW.status := 'late';
  END IF;

  -- Jika sudah ada check_out_time, jangan override kecuali memang dari logic check-in
  IF NEW.check_out_time IS NULL AND NEW.status != 'absent' THEN
    -- Leave it as is (on_time or late)
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
