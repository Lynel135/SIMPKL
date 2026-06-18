-- SQL Migration: Add INSERT and UPDATE policies for Admins and Super Admins on attendance table

-- Drop existing policies if they exist to avoid duplication
DROP POLICY IF EXISTS "Admins can insert student attendance" ON attendance;
DROP POLICY IF EXISTS "Admins can update student attendance" ON attendance;

-- Create INSERT policy for Admins and Super Admins
CREATE POLICY "Admins can insert student attendance"
  ON attendance FOR INSERT
  WITH CHECK (get_user_role() IN ('admin', 'super_admin'));

-- Create UPDATE policy for Admins and Super Admins
CREATE POLICY "Admins can update student attendance"
  ON attendance FOR UPDATE
  USING (get_user_role() IN ('admin', 'super_admin'))
  WITH CHECK (get_user_role() IN ('admin', 'super_admin'));
