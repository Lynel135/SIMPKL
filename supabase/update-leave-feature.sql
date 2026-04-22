-- ============================================
-- SQL SCRIPT UNTUK FITUR IZIN / SAKIT & SETTINGS
-- ============================================

-- 1. Tambah kolom reason (alasan) pada tabel attendance
ALTER TABLE attendance ADD COLUMN reason TEXT;

-- 2. Memperbarui batasan (constraint) pada kolom status
-- Hapus constraint lama
ALTER TABLE attendance DROP CONSTRAINT attendance_status_check;

-- Buat constraint baru yang menyertakan izin, sakit, pending_izin, dan pending_sakit
ALTER TABLE attendance 
ADD CONSTRAINT attendance_status_check 
CHECK (status IN ('on_time', 'late', 'absent', 'no_checkout', 'izin', 'sakit', 'pending_izin', 'pending_sakit'));

-- 3. Memperbarui function determine_attendance_status() agar tidak menimpa status izin/sakit
CREATE OR REPLACE FUNCTION determine_attendance_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Jika status sudah diatur sebagai izin/sakit/pending, jangan lakukan overwrite
  IF NEW.status IN ('izin', 'sakit', 'pending_izin', 'pending_sakit') THEN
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

-- 4. Membuat tabel Settings (untuk keperluan toggle dari Super Admin)
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed data nilai awal require_leave_approval
INSERT INTO settings (key, value) VALUES ('require_leave_approval', 'false')
ON CONFLICT (key) DO NOTHING;

-- Atur RLS untuk settings
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- Semua orang bisa membaca settings
CREATE POLICY "Admins dan Students can read settings"
  ON settings FOR SELECT
  USING (true);

-- Hanya super admin yang bisa mengubah settings
CREATE POLICY "Super admins can manage settings"
  ON settings FOR UPDATE
  USING (get_user_role() = 'super_admin');

CREATE POLICY "Super admins can insert settings"
  ON settings FOR INSERT
  WITH CHECK (get_user_role() = 'super_admin');
