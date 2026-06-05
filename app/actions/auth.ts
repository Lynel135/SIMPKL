'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';

export async function createStudentAccount(data: {
  email: string;
  fullName: string;
  nis: string;
  class: string;
  locationId: string;
  supervisorId?: string;
}) {
  try {
    // 1. Create auth user via admin API (bypasses RLS & doesn't change session)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: 'demo123', // Default simple password, or allow input later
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
      supervisor_id: data.supervisorId,
    });

    if (dbError) throw dbError;

    return { success: true, message: 'Berhasil membuat akun murid' };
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
