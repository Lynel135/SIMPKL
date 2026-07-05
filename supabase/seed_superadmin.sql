-- Enable pgcrypto extension to encrypt passwords
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $X
DECLARE
  super_admin_id uuid := '00000000-0000-0000-0000-000000000100';
BEGIN
  -- 1. Insert into auth.users (Supabase Authentication table)
  INSERT INTO auth.users (
    instance_id, 
    id, 
    aud, 
    role, 
    email, 
    encrypted_password, 
    email_confirmed_at, 
    raw_app_meta_data, 
    raw_user_meta_data, 
    created_at, 
    updated_at
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    super_admin_id,
    'authenticated',
    'authenticated',
    'superadmin@pkl.com',
    crypt('demo123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET encrypted_password = EXCLUDED.encrypted_password;

  -- 2. Insert into public.users (Your public schema)
  INSERT INTO public.users (
    id, 
    email, 
    role, 
    full_name
  )
  VALUES (
    super_admin_id,
    'superadmin@pkl.com',
    'super_admin',
    'Super Admin'
  )
  ON CONFLICT (id) DO UPDATE SET 
    role = EXCLUDED.role, 
    full_name = EXCLUDED.full_name;

END
$X;
