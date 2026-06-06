-- ============================================
-- PKL ATTENDANCE SYSTEM - SUPABASE SETUP
-- ============================================
-- Run this SQL in your Supabase SQL Editor to create the complete database schema

-- ============================================
-- 1. CREATE TABLES
-- ============================================

-- Locations table (PKL internship locations)
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  radius INTEGER NOT NULL DEFAULT 500,
  map_url TEXT,
  type TEXT NOT NULL DEFAULT 'onsite' CHECK (type IN ('onsite', 'remote')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Users table (extends Supabase Auth)
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin', 'super_admin')),
  full_name TEXT NOT NULL,
  nis TEXT UNIQUE,
  class TEXT,
  location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Attendance table
CREATE TABLE attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  check_in_time TIME,
  check_out_time TIME,
  check_in_photo TEXT,
  check_out_photo TEXT,
  check_in_lat DECIMAL(10, 8),
  check_in_lng DECIMAL(11, 8),
  check_out_lat DECIMAL(10, 8),
  check_out_lng DECIMAL(11, 8),
  status TEXT DEFAULT 'absent' CHECK (status IN ('on_time', 'late', 'absent', 'no_checkout')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, date)
);

-- ============================================
-- 2. CREATE INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX idx_attendance_student_id ON attendance(student_id);
CREATE INDEX idx_attendance_date ON attendance(date);
CREATE INDEX idx_attendance_status ON attendance(status);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_location_id ON users(location_id);

-- ============================================
-- 3. ENABLE ROW LEVEL SECURITY (RLS)
-- ============================================

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 4. RLS POLICIES - LOCATIONS
-- ============================================

-- Admins and super_admins can see all locations
CREATE POLICY "Admins can view all locations"
  ON locations FOR SELECT
  USING (
    get_user_role() IN ('admin', 'super_admin')
  );

-- Students can see their assigned location
CREATE POLICY "Students can view their location"
  ON locations FOR SELECT
  USING (
    auth.uid() IN (
      SELECT id FROM users WHERE location_id = locations.id AND role = 'student'
    )
  );

-- Admins and super admins can manage locations
CREATE POLICY "Admins and super admins can create locations"
  ON locations FOR INSERT
  WITH CHECK (
    get_user_role() IN ('admin', 'super_admin')
  );

CREATE POLICY "Admins and super admins can update locations"
  ON locations FOR UPDATE
  USING (
    get_user_role() IN ('admin', 'super_admin')
  );

CREATE POLICY "Admins and super admins can delete locations"
  ON locations FOR DELETE
  USING (
    get_user_role() IN ('admin', 'super_admin')
  );

-- ============================================
-- 5. RLS POLICIES - USERS
-- ============================================

-- Function to safely get user role without triggering infinite recursion in RLS
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM users WHERE id = auth.uid();
$$;

-- Users can see their own profile
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  USING (auth.uid() = id);

-- Admins can see all students
CREATE POLICY "Admins can view all students"
  ON users FOR SELECT
  USING (
    get_user_role() IN ('admin', 'super_admin')
  );

-- Super admins can manage users
CREATE POLICY "Super admins can view all users"
  ON users FOR SELECT
  USING (
    get_user_role() = 'super_admin'
  );

CREATE POLICY "Super admins can create users"
  ON users FOR INSERT
  WITH CHECK (
    get_user_role() = 'super_admin'
  );

CREATE POLICY "Admins and super admins can update users"
  ON users FOR UPDATE
  USING (
    get_user_role() = 'super_admin' OR
    (get_user_role() = 'admin' AND role = 'student')
  );

-- ============================================
-- 6. RLS POLICIES - ATTENDANCE
-- ============================================

-- Students can see their own attendance
CREATE POLICY "Students can view own attendance"
  ON attendance FOR SELECT
  USING (auth.uid() = student_id);

-- Admins can see attendance of their students
CREATE POLICY "Admins can view student attendance"
  ON attendance FOR SELECT
  USING (
    get_user_role() IN ('admin', 'super_admin')
  );

-- Students can insert their own attendance
CREATE POLICY "Students can insert own attendance"
  ON attendance FOR INSERT
  WITH CHECK (auth.uid() = student_id);

-- Students can update their own attendance
CREATE POLICY "Students can update own attendance"
  ON attendance FOR UPDATE
  USING (auth.uid() = student_id);

-- ============================================
-- 7. SEED DATA - LOCATIONS
-- ============================================

INSERT INTO locations (name, latitude, longitude, radius, type) VALUES
  ('PT. Digital Nusantara', -6.2088, 106.8456, 500, 'onsite'),
  ('PT. Teknologi Indonesia', -6.1751, 106.8249, 500, 'onsite');

-- ============================================
-- 8. SEED DATA - USERS (DEMO ACCOUNTS)
-- ============================================
-- NOTE: You need to create these users via Supabase Auth Dashboard manually or use the signup flow
-- Email: student1@demo.com | Password: demo123 | Role: student
-- Email: student2@demo.com | Password: demo123 | Role: student
-- ... (repeat for all 8 students)
-- Email: admin@demo.com | Password: demo123 | Role: admin
-- Email: superadmin@demo.com | Password: demo123 | Role: super_admin

-- Example: If user IDs are already created in auth.users, insert them here
-- Replace the UUIDs with actual auth user IDs from your Supabase project

-- Get location IDs first
-- WITH loc_ids AS (
--   SELECT id FROM locations LIMIT 1
-- )
-- INSERT INTO users (id, email, role, full_name, nis, class, location_id) VALUES
--   -- Note: Replace these UUIDs with actual auth.users IDs from your Supabase project
--   ('00000000-0000-0000-0000-000000000001', 'ahmad@demo.com', 'student', 'Ahmad Rizky', '2024001', 'XII RPL 1', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000002', 'siti@demo.com', 'student', 'Siti Nurhaliza', '2024002', 'XII RPL 1', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000003', 'budi@demo.com', 'student', 'Budi Santoso', '2024003', 'XII RPL 2', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000004', 'dewi@demo.com', 'student', 'Dewi Lestari', '2024004', 'XII RPL 2', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000005', 'eko@demo.com', 'student', 'Eko Prasetyo', '2024005', 'XII TKJ 1', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000006', 'fitri@demo.com', 'student', 'Fitri Handayani', '2024006', 'XII TKJ 1', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000007', 'gilang@demo.com', 'student', 'Gilang Ramadhan', '2024007', 'XII RPL 1', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000008', 'hana@demo.com', 'student', 'Hana Permata', '2024008', 'XII TKJ 2', (SELECT id FROM locations LIMIT 1)),
--   ('00000000-0000-0000-0000-000000000099', 'admin@demo.com', 'admin', 'Admin User', NULL, NULL, NULL),
--   ('00000000-0000-0000-0000-000000000100', 'superadmin@demo.com', 'super_admin', 'Super Admin User', NULL, NULL, NULL)
-- ON CONFLICT (id) DO NOTHING;

-- ============================================
-- 9. CREATE FUNCTIONS (OPTIONAL)
-- ============================================

-- Function to automatically determine attendance status
CREATE OR REPLACE FUNCTION determine_attendance_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Determine status based on check-in time
  IF NEW.check_in_time IS NULL THEN
    NEW.status := 'absent';
  ELSIF NEW.check_in_time <= '08:00'::TIME THEN
    NEW.status := 'on_time';
  ELSE
    NEW.status := 'late';
  END IF;

  -- If no check-out time, set status to no_checkout
  IF NEW.check_out_time IS NULL AND NEW.status != 'absent' THEN
    NEW.status := 'no_checkout';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function
CREATE TRIGGER attendance_status_trigger
BEFORE INSERT OR UPDATE ON attendance
FOR EACH ROW
EXECUTE FUNCTION determine_attendance_status();

-- ============================================
-- 10. SETUP INSTRUCTIONS
-- ============================================
-- 
-- IMPORTANT: After running this SQL:
--
-- 1. Create Auth Users:
--    - Go to Supabase Dashboard → Authentication → Users
--    - Create the following users:
--      * ahmad@demo.com (password: demo123)
--      * siti@demo.com (password: demo123)
--      * budi@demo.com (password: demo123)
--      * dewi@demo.com (password: demo123)
--      * eko@demo.com (password: demo123)
--      * fitri@demo.com (password: demo123)
--      * gilang@demo.com (password: demo123)
--      * hana@demo.com (password: demo123)
--      * admin@demo.com (password: demo123)
--      * superadmin@demo.com (password: demo123)
--
-- 2. Copy the UUIDs of these users
--
-- 3. Update the seed data INSERT statement above with actual UUIDs
--
-- 4. Get your Supabase credentials:
--    - Project URL: https://[project-id].supabase.co
--    - Anon Key: Go to Settings → API
--
-- 5. Add to .env.local:
--    NEXT_PUBLIC_SUPABASE_URL=https://[project-id].supabase.co
--    NEXT_PUBLIC_SUPABASE_ANON_KEY=[your-anon-key]
--
-- ============================================

