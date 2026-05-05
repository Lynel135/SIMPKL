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

// ── Local Storage helpers ─────────────────────────────────────────────────────
const LS_KEY = 'simpkl-user-profile';

function saveProfileToLS(profile: User) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(profile));
  } catch {
    // localStorage tidak tersedia (incognito mode tertentu) — abaikan
  }
}

function loadProfileFromLS(): User | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function clearProfileFromLS() {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // abaikan
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Inisialisasi user LANGSUNG dari localStorage — tidak perlu tunggu network.
  // Ini kunci utama untuk menghilangkan stuck-loading saat hard reload.
  const cachedProfile = typeof window !== 'undefined' ? loadProfileFromLS() : null;
  const [user,      setUser]      = useState<User | null>(cachedProfile);
  const [isLoading, setIsLoading] = useState(!cachedProfile); // jika ada cache, tidak perlu loading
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
      if (mountedRef.current && profile) {
        setUser(profile);
        saveProfileToLS(profile);
      }
    }
  }, [loadProfile]);

  // ── Background session verification via Supabase ─────────────────────────
  useEffect(() => {
    mountedRef.current = true;

    /**
     * onAuthStateChange berjalan di background untuk memverifikasi sesi Supabase.
     * Karena user sudah di-set dari localStorage di atas, ini TIDAK memblokir UI.
     *
     * Alur:
     * 1. Saat hard reload: user langsung ter-restore dari localStorage (tanpa loading).
     * 2. Supabase INITIAL_SESSION dijalankan di background:
     *    - Jika sesi masih valid  → update profil (kalau ada perubahan data)
     *    - Jika sesi expired/tidak ada → bersihkan state & localStorage
     */
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mountedRef.current) return;
        console.log('[Auth] event:', event, '| user:', session?.user?.id ?? 'none');

        if (session?.user) {
          // Sesi valid. Update profil dari DB di background.
          const profile = await loadProfile(session.user.id);
          if (mountedRef.current) {
            if (profile) {
              setUser(profile);
              saveProfileToLS(profile);
            }
            setIsLoading(false);
          }
        } else {
          // Sesi tidak ada / expired.
          // Jika INITIAL_SESSION dan ada cache lokal, jangan langsung logout —
          // biarkan cache tetap aktif sampai Supabase benar-benar mengkonfirmasi sesi habis.
          if (event !== 'INITIAL_SESSION') {
            if (mountedRef.current) {
              setUser(null);
              clearProfileFromLS();
            }
          }
          if (mountedRef.current) {
            setIsLoading(false);
          }
        }
      }
    );

    // Safety net: maksimal 4 detik tunggu Supabase, lalu selesai.
    // Jika ada cache, ini hampir tidak pernah terpicu karena isLoading sudah false.
    const safetyTimer = setTimeout(() => {
      if (mountedRef.current) {
        console.warn('[Auth] Safety timer triggered — forcing isLoading=false');
        setIsLoading(false);
      }
    }, 4000);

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
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login'))      return { success: false, error: 'Email atau password salah.' };
        if (msg.includes('email not confirmed')) return { success: false, error: 'Email belum dikonfirmasi.' };
        if (msg.includes('network'))            return { success: false, error: 'Tidak ada koneksi internet.' };
        throw error;
      }

      if (!data.user) return { success: false, error: 'User tidak ditemukan.' };

      const profile = await loadProfile(data.user.id);
      if (!profile)  return { success: false, error: 'Profil akun tidak ditemukan di database.' };

      // Simpan profil ke localStorage SEBELUM redirect agar tersedia saat hard reload.
      saveProfileToLS(profile);
      if (mountedRef.current) setUser(profile);

      return { success: true, role: profile.role };
    } catch (err: any) {
      console.error('[Auth] login error:', err);
      return { success: false, error: err.message ?? 'Terjadi kesalahan, coba lagi.' };
    }
  }, [loadProfile]);

  // ── Logout ───────────────────────────────────────────────────────────────
  const handleLogout = useCallback(async () => {
    // Bersihkan localStorage TERLEBIH DAHULU sebelum signOut
    // agar tidak ada window redirect yang sempat membaca cache lama.
    clearProfileFromLS();
    if (mountedRef.current) setUser(null);

    try {
      await supabase.auth.signOut();
    } catch (err) {
      // Supabase kadang throw kalau session sudah tidak valid di server — tidak berbahaya.
      console.warn('[Auth] signOut error (harmless):', err);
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
