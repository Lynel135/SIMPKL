-- ==============================================================================
-- SQL Migration: Bypass Journal Date Check for Super Admin (Fixed)
-- ==============================================================================
-- Masalah sebelumnya: Entry Jurnal Massal dijalankan dari Server Action 
-- menggunakan Service Role (bukan JWT user). Sehingga auth.uid() bernilai null 
-- dan role tidak terdeteksi.

CREATE OR REPLACE FUNCTION public.check_journal_entry_date()
RETURNS TRIGGER AS $$
DECLARE
  v_user_role TEXT;
BEGIN
  -- 1. Deteksi jika eksekusi berasal dari Service Role (Server Actions)
  -- SupabaseAdmin tidak menggunakan auth.uid(), jadi jika null berarti sistem.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- 2. Dapatkan role pengguna yang sedang login
  v_user_role := public.get_user_role();

  -- Buka kunci untuk super_admin jika mereka mengubah dari client browser
  IF v_user_role = 'super_admin' THEN
    RETURN NEW;
  END IF;

  -- 3. Aturan normal untuk siswa/admin: Maksimal mundur 3 hari
  IF NEW.entry_date < (timezone('Asia/Jakarta'::text, now()))::date - interval '3 days' 
     OR NEW.entry_date > (timezone('Asia/Jakarta'::text, now()))::date THEN
    RAISE EXCEPTION 'Pengisian jurnal hanya diperbolehkan untuk 3 hari terakhir dan tidak boleh untuk hari masa depan.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
