-- ==============================================================================
-- SQL Migration: Allow Authenticated Users to View Teacher/Admin Profiles
-- ==============================================================================
-- Jalankan skrip ini di SQL Editor Supabase Anda untuk 
-- memperbolehkan siswa melihat detail profil Guru Pembimbing (admin/super_admin).

-- 1. Buat policy SELECT baru pada tabel users
CREATE POLICY "Allow authenticated users to view admin profiles" 
  ON public.users 
  FOR SELECT 
  TO authenticated 
  USING (role IN ('admin', 'super_admin'));

-- 2. Konfirmasi policy berhasil dibuat
COMMENT ON POLICY "Allow authenticated users to view admin profiles" ON public.users 
  IS 'Mengizinkan siswa (dan pengguna terautentikasi lainnya) untuk melihat nama dan detail Guru Pembimbing (admin/super_admin)';
