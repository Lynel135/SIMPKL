-- ============================================================
-- SQL Migration: Add Supervisor (Guru Pembimbing) Field
-- ============================================================
-- Jalankan skrip ini di SQL Editor Supabase Anda untuk 
-- menambahkan kolom supervisor ke tabel profil users.

-- 1. Tambahkan kolom supervisor_id yang merujuk ke tabel users(id) sendiri
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS supervisor_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- 2. Buat indeks pada kolom supervisor_id agar performa filter cepat
CREATE INDEX IF NOT EXISTS idx_users_supervisor_id ON users(supervisor_id);

-- 3. Konfirmasi struktur tabel terupdate
COMMENT ON COLUMN users.supervisor_id IS 'UUID Guru Pembimbing (admin/super_admin) yang membimbing siswa ini';
