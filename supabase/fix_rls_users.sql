-- Aktifkan RLS pada tabel users (jika belum)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Hapus policy lama jika ada untuk mencegah duplikasi
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Admins can view all students" ON public.users;
DROP POLICY IF EXISTS "Super admins can view all users" ON public.users;

-- Buat policy agar user yang login bisa melihat datanya sendiri
CREATE POLICY "Users can view own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

-- Buat policy agar user bisa update datanya sendiri
CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);
