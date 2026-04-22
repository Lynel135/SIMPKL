-- ============================================
-- FIX: LEAVE APPROVAL (IZIN/SAKIT) NOT WORKING
-- ============================================
-- Masalah: Admin setuju/tolak izin tapi status tetap pending setelah refresh
-- Penyebab 1: Trigger determine_attendance_status() menimpa status izin/sakit
-- Penyebab 2: Tidak ada RLS policy yang mengizinkan admin UPDATE attendance

-- ============================================
-- 1. UPDATE TRIGGER: Tambahkan guard untuk izin/sakit/pending
-- ============================================
CREATE OR REPLACE FUNCTION determine_attendance_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Jika status sudah diatur sebagai izin/sakit/pending, jangan lakukan overwrite
  IF NEW.status IN ('izin', 'sakit', 'pending_izin', 'pending_sakit') THEN
    RETURN NEW;
  END IF;

  -- Jika reject (set ke absent), jangan overwrite
  IF NEW.status = 'absent' AND (OLD.status IN ('pending_izin', 'pending_sakit', 'izin', 'sakit') OR OLD.status IS NULL) THEN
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

  -- If check-in exists but no check-out time, set status to no_checkout
  IF NEW.check_in_time IS NOT NULL AND NEW.check_out_time IS NULL THEN
    NEW.status := 'no_checkout';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 2. ADD RLS POLICY: Admin bisa UPDATE attendance (untuk approve/reject)
-- ============================================
DROP POLICY IF EXISTS "Admins can update student attendance" ON attendance;

CREATE POLICY "Admins can update student attendance"
  ON attendance FOR UPDATE
  USING (get_user_role() IN ('admin', 'super_admin'));

-- ============================================
-- 3. UPDATE CONSTRAINT: Pastikan status constraint mendukung izin/sakit
-- ============================================
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_status_check;

ALTER TABLE attendance
ADD CONSTRAINT attendance_status_check
CHECK (status IN ('on_time', 'late', 'absent', 'no_checkout', 'izin', 'sakit', 'pending_izin', 'pending_sakit'));

-- ============================================
-- 4. VERIFIKASI: Cek data yang mungkin sudah terlanjur rusak
-- ============================================
-- Hapus checkInTime dari record izin/sakit yang terlanjur tersimpan dengan checkInTime
UPDATE attendance
SET check_in_time = NULL
WHERE status IN ('izin', 'sakit', 'pending_izin', 'pending_sakit')
  AND check_in_time IS NOT NULL;
