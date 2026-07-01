'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export async function createStudentAccount(data: {
  email: string;
  fullName: string;
  nis: string;
  class: string;
  locationId: string;
  supervisorIds?: string[];
  isFlexible?: boolean;
  customCheckInTime?: string | null;
  customCheckOutTime?: string | null;
}) {
  try {
    // 1. Create auth user via admin API (bypasses RLS & doesn't change session)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: 'demo123', // Default simple password
      email_confirm: true, // Auto-confirm for simplicity
    });

    if (authError) throw authError;

    if (!authData.user) throw new Error('Gagal membuat auth user');

    // 2. Insert into public.users profile table
    const { error: dbError } = await supabaseAdmin.from('users').insert({
      id: authData.user.id,
      email: data.email,
      full_name: data.fullName,
      role: 'student',
      nis: data.nis,
      class: data.class,
      location_id: data.locationId,
      supervisor_id: data.supervisorIds && data.supervisorIds.length > 0 ? data.supervisorIds[0] : null,
      is_flexible: data.isFlexible ?? false,
      custom_check_in_time: data.customCheckInTime ?? null,
      custom_check_out_time: data.customCheckOutTime ?? null,
    });

    if (dbError) throw dbError;

    // 3. Ambil student_id dari students (dibuat via trigger handle_user_role_sync)
    const { data: studentData, error: studentError } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    // 4. Insert relationships in teacher_students mapping
    if (data.supervisorIds && data.supervisorIds.length > 0) {
      if (!studentError && studentData) {
        // Ambil teacher IDs dari teachers berdasarkan user_ids
        const { data: teachersData, error: teachersError } = await supabaseAdmin
          .from('teachers')
          .select('id')
          .in('user_id', data.supervisorIds);

        if (!teachersError && teachersData && teachersData.length > 0) {
          const toInsert = teachersData.map(t => ({
            student_id: studentData.id,
            teacher_id: t.id
          }));
          const { error: tsError } = await supabaseAdmin.from('teacher_students').insert(toInsert);
          if (tsError) console.error('Error inserting teacher_students mapping:', tsError);
        }
      }
    }

    return { success: true, message: 'Berhasil membuat akun murid', studentId: studentData?.id };
  } catch (err: any) {
    console.error('Error creating student:', err);
    return { success: false, error: err.message || 'Terjadi kesalahan' };
  }
}

export async function createAdminAccount(data: {
  email: string;
  fullName: string;
  role: 'admin' | 'super_admin';
}) {
  try {
    // 1. Create auth user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: 'demo123', // Default simple password
      email_confirm: true,
    });

    if (authError) throw authError;

    if (!authData.user) throw new Error('Gagal membuat auth user');

    // 2. Insert into public.users
    const { error: dbError } = await supabaseAdmin.from('users').insert({
      id: authData.user.id,
      email: data.email,
      full_name: data.fullName,
      role: data.role,
    });

    if (dbError) throw dbError;

    return { success: true, message: 'Berhasil membuat akun admin' };
  } catch (err: any) {
    console.error('Error creating admin:', err);
    return { success: false, error: err.message || 'Terjadi kesalahan' };
  }
}

export async function updateFaceDescriptorAction(userId: string, descriptor: number[] | number[][]) {
  try {
    const { error } = await supabaseAdmin.from('users').update({ face_descriptor: descriptor }).eq('id', userId);
    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error('Error saving face descriptor:', err);
    return { success: false, error: err.message || 'Gagal menyimpan Face ID' };
  }
}

export async function changeUserPasswordByAdmin(userId: string, newPassword: string) {
  try {
    if (newPassword.length < 6) {
      throw new Error('Password baru minimal 6 karakter.');
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword
    });

    if (error) throw error;
    return { success: true, message: 'Password user berhasil diubah!' };
  } catch (err: any) {
    console.error('Error changing user password by admin:', err);
    return { success: false, error: err.message || 'Gagal mengubah password user.' };
  }
}
