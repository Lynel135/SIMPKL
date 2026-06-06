-- 1. Drop existing recursive and custom policies
DROP POLICY IF EXISTS "Admins can view all locations" ON locations;
DROP POLICY IF EXISTS "Super admins can create locations" ON locations;
DROP POLICY IF EXISTS "Super admins can update locations" ON locations;
DROP POLICY IF EXISTS "Super admins can delete locations" ON locations;
DROP POLICY IF EXISTS "Admins and super admins can create locations" ON locations;
DROP POLICY IF EXISTS "Admins and super admins can update locations" ON locations;
DROP POLICY IF EXISTS "Admins and super admins can delete locations" ON locations;

DROP POLICY IF EXISTS "Admins can view all students" ON users;
DROP POLICY IF EXISTS "Super admins can view all users" ON users;
DROP POLICY IF EXISTS "Super admins can create users" ON users;
DROP POLICY IF EXISTS "Super admins can update users" ON users;
DROP POLICY IF EXISTS "Admins and super admins can update users" ON users;

DROP POLICY IF EXISTS "Admins can view student attendance" ON attendance;

-- 2. Create the SECURITY DEFINER function to bypass recursion
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM users WHERE id = auth.uid();
$$;

-- 3. Recreate safe policies for locations
CREATE POLICY "Admins can view all locations"
  ON locations FOR SELECT
  USING (get_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Admins and super admins can create locations"
  ON locations FOR INSERT
  WITH CHECK (get_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Admins and super admins can update locations"
  ON locations FOR UPDATE
  USING (get_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Admins and super admins can delete locations"
  ON locations FOR DELETE
  USING (get_user_role() IN ('admin', 'super_admin'));

-- 4. Recreate safe policies for users
CREATE POLICY "Admins can view all students"
  ON users FOR SELECT
  USING (get_user_role() IN ('admin', 'super_admin'));

CREATE POLICY "Super admins can view all users"
  ON users FOR SELECT
  USING (get_user_role() = 'super_admin');

CREATE POLICY "Super admins can create users"
  ON users FOR INSERT
  WITH CHECK (get_user_role() = 'super_admin');

CREATE POLICY "Admins and super admins can update users"
  ON users FOR UPDATE
  USING (
    get_user_role() = 'super_admin' OR 
    (get_user_role() = 'admin' AND role = 'student')
  );

-- 5. Recreate safe policies for attendance
CREATE POLICY "Admins can view student attendance"
  ON attendance FOR SELECT
  USING (get_user_role() IN ('admin', 'super_admin'));
