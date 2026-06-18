-- ==============================================================================
-- SQL Migration: Enforce Today-Only Journal Submissions
-- ==============================================================================
-- Jalankan skrip ini di SQL Editor Supabase Anda untuk 
-- mencegah siswa mengisi jurnal untuk hari sebelum/sesudahnya (retroaktif).

-- 1. Buat fungsi validasi tanggal pengisian jurnal
CREATE OR REPLACE FUNCTION public.check_journal_entry_date()
RETURNS TRIGGER AS $$
BEGIN
  -- Bandingkan tanggal entri baru dengan tanggal hari ini di zona waktu WIB (Asia/Jakarta)
  IF NEW.entry_date != (timezone('Asia/Jakarta'::text, now()))::date THEN
    RAISE EXCEPTION 'Pengisian jurnal hanya diperbolehkan untuk hari ini (% WIB). Anda tidak diperbolehkan mengisi jurnal untuk hari sebelumnya atau masa depan.', 
      (timezone('Asia/Jakarta'::text, now()))::date;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Buat trigger yang berjalan sebelum data jurnal disisipkan (INSERT)
DROP TRIGGER IF EXISTS enforce_journal_entry_date ON public.journal_entries;

CREATE TRIGGER enforce_journal_entry_date
  BEFORE INSERT ON public.journal_entries
  FOR EACH ROW 
  EXECUTE FUNCTION public.check_journal_entry_date();

-- 3. Tambahkan keterangan deskripsi pada trigger
COMMENT ON TRIGGER enforce_journal_entry_date ON public.journal_entries 
  IS 'Menolak pengisian jurnal di luar tanggal hari ini waktu Asia/Jakarta untuk integritas data';
