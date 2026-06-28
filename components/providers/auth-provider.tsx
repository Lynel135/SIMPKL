'use client';

import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { User } from '@/lib/types';
import { supabase } from '@/lib/supabase/client';
import { getUserById } from '@/lib/api';
import { toast } from 'sonner';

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
  /**
   * FIX HYDRATION (React Error #418):
   * Jangan gunakan lazy initializer yang membaca localStorage —
   * itu menyebabkan mismatch antara SSR (server: null) dan client (dari cache).
   *
   * Solusi: Selalu mulai dari null/true, lalu muat cache di useEffect (client-only).
   * Ini aman untuk SSR dan tidak menyebabkan hydration error.
   */
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const mountedRef = useRef(true);
  // Flag untuk mencegah double loadProfile: saat login manual sudah memanggil
  // loadProfile, onAuthStateChange (SIGNED_IN) tidak perlu memanggil lagi.
  const loginInProgressRef = useRef(false);
  // Flag untuk menandai bahwa cache sudah di-restore (hindari race condition)
  const cacheRestoredRef = useRef(false);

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

  // ── STEP 1: Restore cache dari localStorage SEGERA saat mount ────────────
  // Ini dijalankan di useEffect (client-only) sehingga tidak menyebabkan
  // hydration mismatch. Jika ada cache valid, isLoading langsung false.
  useEffect(() => {
    const cached = loadProfileFromLS();
    if (cached) {
      setUser(cached);
      setIsLoading(false);
      cacheRestoredRef.current = true;
      console.log('[Auth] Cache restored from localStorage. User:', cached.email);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Hanya dijalankan SEKALI saat mount

  // ── STEP 2: Session verifikasi via Supabase di background ─────────────────
  useEffect(() => {
    mountedRef.current = true;

    /**
     * onAuthStateChange mengelola siklus hidup sesi Supabase.
     *
     * Alur yang diperbaiki:
     * 1. INITIAL_SESSION + session valid   → update profil dari DB (background)
     * 2. INITIAL_SESSION + session null    → session expired → AUTO LOGOUT + notifikasi
     * 3. SIGNED_IN (setelah login manual)  → skip loadProfile (sudah dilakukan di handleLogin)
     * 4. SIGNED_IN (OAuth/magic link)      → load profil
     * 5. SIGNED_OUT / TOKEN_REFRESHED dsb → update state sesuai
     */
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mountedRef.current) return;
        console.log('[Auth] event:', event, '| user:', session?.user?.id ?? 'none');

        if (session?.user) {
          // Jika login manual sedang berjalan (handleLogin sudah set user + profile),
          // skip loadProfile untuk menghindari double request.
          if (loginInProgressRef.current && event === 'SIGNED_IN') {
            loginInProgressRef.current = false;
            if (mountedRef.current) setIsLoading(false);
            return;
          }

          // Sesi valid — update profil dari DB di background.
          // Jika ada cache, isLoading sudah false dari STEP 1, jadi update
          // ini dilakukan diam-diam tanpa menampilkan loading.
          const profile = await loadProfile(session.user.id);
          if (mountedRef.current) {
            if (profile) {
              setUser(profile);
              saveProfileToLS(profile);
            }
            // Pastikan isLoading false (relevan jika tidak ada cache)
            setIsLoading(false);
          }
        } else {
          // Tidak ada sesi aktif.
          if (event === 'INITIAL_SESSION') {
            // Session expired atau belum pernah login.
            // Jika ada cache localStorage → berarti sesi sudah habis saat offline/lama tidak aktif.
            const hadCachedProfile = cacheRestoredRef.current;
            if (mountedRef.current) {
              if (hadCachedProfile) {
                // Bersihkan state dan cache
                setUser(null);
                clearProfileFromLS();
                cacheRestoredRef.current = false;
                // Notifikasi agar user tahu kenapa di-redirect ke login
                toast.info('Sesi Anda telah berakhir. Silakan login kembali.', {
                  duration: 5000,
                });
              }
              setIsLoading(false);
            }
          } else {
            // Event lain (SIGNED_OUT, USER_DELETED, dll) → logout bersih
            if (mountedRef.current) {
              setUser(null);
              clearProfileFromLS();
              cacheRestoredRef.current = false;
              setIsLoading(false);
            }
          }
        }
      }
    );

    // Safety net: maksimal 8 detik.
    // Dengan cache restoration di STEP 1, timer ini hanya relevan jika:
    // - Tidak ada cache DAN
    // - onAuthStateChange tidak pernah fire (edge case: network error parah)
    const safetyTimer = setTimeout(() => {
      if (mountedRef.current) {
        console.warn('[Auth] Safety timer triggered — forcing isLoading=false');
        setIsLoading(false);
      }
    }, 8000);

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
      // Tandai bahwa proses login manual sedang berlangsung.
      // onAuthStateChange (SIGNED_IN) akan skip loadProfile jika flag ini aktif.
      loginInProgressRef.current = true;

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        loginInProgressRef.current = false;
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login'))      return { success: false, error: 'Email atau password salah.' };
        if (msg.includes('email not confirmed')) return { success: false, error: 'Email belum dikonfirmasi.' };
        if (msg.includes('network'))            return { success: false, error: 'Tidak ada koneksi internet.' };
        throw error;
      }

      if (!data.user) {
        loginInProgressRef.current = false;
        return { success: false, error: 'User tidak ditemukan.' };
      }

      const profile = await loadProfile(data.user.id);
      if (!profile) {
        loginInProgressRef.current = false;
        return { success: false, error: 'Profil akun tidak ditemukan di database.' };
      }

      // Simpan profil ke localStorage SEBELUM redirect agar tersedia saat hard reload.
      saveProfileToLS(profile);
      cacheRestoredRef.current = true;
      if (mountedRef.current) setUser(profile);
      // loginInProgressRef akan di-reset oleh onAuthStateChange saat SIGNED_IN fire.

      return { success: true, role: profile.role };
    } catch (err: any) {
      loginInProgressRef.current = false;
      console.error('[Auth] login error:', err);
      return { success: false, error: err.message ?? 'Terjadi kesalahan, coba lagi.' };
    }
  }, [loadProfile]);

  // ── Logout ───────────────────────────────────────────────────────────────
  const handleLogout = useCallback(async () => {
    // Bersihkan localStorage TERLEBIH DAHULU sebelum signOut
    // agar tidak ada window redirect yang sempat membaca cache lama.
    clearProfileFromLS();
    cacheRestoredRef.current = false;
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
