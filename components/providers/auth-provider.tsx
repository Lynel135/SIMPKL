'use client';

import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { User } from '@/lib/types';
import { supabase } from '@/lib/supabase/client';
import { getUserById } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login:  (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user,      setUser]      = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const mountedRef = useRef(true);

  // ── Helper: ambil profil dari DB ─────────────────────────────────────────
  const loadProfile = useCallback(async (userId: string): Promise<User | null> => {
    try {
      return await getUserById(userId);
    } catch (err) {
      console.error('[Auth] loadProfile error:', err);
      return null;
    }
  }, []);

  // ── Ekspose refreshUser untuk komponen yang butuh re-fetch profil ────────
  const refreshUser = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const profile = await loadProfile(session.user.id);
      if (mountedRef.current) setUser(profile);
    }
  }, [loadProfile]);

  // ── Inisialisasi session ─────────────────────────────────────────────────
  useEffect(() => {
    mountedRef.current = true;

    /**
     * onAuthStateChange adalah cara resmi Supabase untuk mendengarkan session.
     * Event INITIAL_SESSION dipanggil segera saat client diinisialisasi —
     * artinya kita tidak perlu getSession() manual.
     *
     * Event yang mungkin:
     *   INITIAL_SESSION  → saat pertama kali load (bisa null kalau belum login)
     *   SIGNED_IN        → setelah login atau token di-refresh
     *   TOKEN_REFRESHED  → refresh token berhasil
     *   SIGNED_OUT       → logout
     *   USER_UPDATED     → data user berubah
     */
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mountedRef.current) return;
        console.log('[Auth] event:', event, '| user:', session?.user?.id ?? 'none');

        if (session?.user) {
          const profile = await loadProfile(session.user.id);
          if (mountedRef.current) {
            setUser(profile);
            setIsLoading(false);
          }
        } else {
          if (mountedRef.current) {
            setUser(null);
            setIsLoading(false);
          }
        }
      }
    );

    // Safety net: jika INITIAL_SESSION tidak terpicu dalam 5 detik
    // (bisa terjadi di browser lama / jaringan lambat), paksa selesai.
    const safetyTimer = setTimeout(() => {
      if (mountedRef.current && isLoading) {
        console.warn('[Auth] Safety timer triggered — forcing isLoading=false');
        setIsLoading(false);
      }
    }, 5000);

    return () => {
      mountedRef.current = false;
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Login ────────────────────────────────────────────────────────────────
  const handleLogin = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        // Pesan error yang lebih ramah untuk user
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login'))   return { success: false, error: 'Email atau password salah.' };
        if (msg.includes('email not confirmed')) return { success: false, error: 'Email belum dikonfirmasi.' };
        if (msg.includes('network'))         return { success: false, error: 'Tidak ada koneksi internet.' };
        throw error;
      }

      if (!data.user) return { success: false, error: 'User tidak ditemukan.' };

      const profile = await loadProfile(data.user.id);
      if (!profile)  return { success: false, error: 'Profil akun tidak ditemukan di database.' };

      if (mountedRef.current) setUser(profile);
      return { success: true, role: profile.role };
    } catch (err: any) {
      console.error('[Auth] login error:', err);
      return { success: false, error: err.message ?? 'Terjadi kesalahan, coba lagi.' };
    }
  }, [loadProfile]);

  // ── Logout ───────────────────────────────────────────────────────────────
  const handleLogout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      // Supabase kadang throw kalau session sudah tidak valid di server —
      // ini tidak berbahaya, kita tetap bersihkan state lokal.
      console.warn('[Auth] signOut error (harmless):', err);
    } finally {
      if (mountedRef.current) setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isLoading,
      isAuthenticated: !!user,
      login:       handleLogin,
      logout:      handleLogout,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
