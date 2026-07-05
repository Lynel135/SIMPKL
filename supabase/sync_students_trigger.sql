-- 1. Buat fungsi sinkronisasi (jika belum ada)
CREATE OR REPLACE FUNCTION public.handle_user_role_sync()
RETURNS trigger AS $XX
BEGIN
  IF NEW.role = 'student' THEN
    INSERT INTO public.students (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF NEW.role = 'teacher' THEN
    INSERT INTO public.teachers (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$XX LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Hapus trigger lama jika ada
DROP TRIGGER IF EXISTS on_user_role_sync ON public.users;

-- 3. Pasang trigger baru pada tabel users
CREATE TRIGGER on_user_role_sync
  AFTER INSERT OR UPDATE OF role ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_user_role_sync();

-- 4. Backfill data lama yang belum tersinkron
INSERT INTO public.students (user_id)
SELECT id FROM public.users WHERE role = 'student'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.teachers (user_id)
SELECT id FROM public.users WHERE role = 'teacher'
ON CONFLICT (user_id) DO NOTHING;
