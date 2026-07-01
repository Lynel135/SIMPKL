'use client';

import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { User } from '@/lib/types';
import { supabase } from '@/lib/supabase/client';
import { getUserById } from '@/lib/api';
import { toast } from 'sonner';
import { Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login:  (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LS_KEY = 'simpkl-user-profile';

function saveProfileToLS(profile: User) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(profile));
  } catch {
    // ignore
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
    // ignore
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);

  const mountedRef = useRef(true);
  const loginInProgressRef = useRef(false);
  const cacheRestoredRef = useRef(false);

  // Helper untuk meload profil dari DB
  const loadProfile = useCallback(async (userId: string): Promise<User | null> => {
    try {
      return await getUserById(userId);
    } catch (err) {
      console.error('[Auth] loadProfile error:', err);
      return null;
    }
  }, []);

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

  // useEffect terpisah untuk me-load profile ketika session dideteksi berubah.
  // Ini menghindari deadlock di internal supabase-js karena tidak memanggil query asinkron
  // di dalam thread callback onAuthStateChange secara langsung.
  useEffect(() => {
    if (!supabaseSession?.user) return;
    const userId = supabaseSession.user.id;

    let active = true;
    async function fetchUpdatedProfile() {
      const profile = await loadProfile(userId);
      if (active && profile && mountedRef.current) {
        setUser(profile);
        saveProfileToLS(profile);
        setIsLoading(false);
      }
    }
    
    fetchUpdatedProfile();

    return () => {
      active = false;
    };
  }, [supabaseSession, loadProfile]);

  // Inisialisasi Auth tunggal yang terintegrasi (TIDAK ADA hydration error & bebas dari infinite loading)
  useEffect(() => {
    mountedRef.current = true;

    async function initAuth() {
      // 1. Coba pulihkan dari cache lokal (cepat untuk UI)
      const cached = loadProfileFromLS();
      if (cached && mountedRef.current) {
        setUser(cached);
        setIsLoading(false);
        cacheRestoredRef.current = true;
        console.log('[Auth] Cache restored from localStorage:', cached.email);
      }

      // 2. Ambil session aktual dari Supabase
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!mountedRef.current) return;

        if (session?.user) {
          // Set session secara sinkron agar memicu useEffect di atas (menghindari deadlock)
          setSupabaseSession(session);
        } else {
          // Tidak ada sesi aktif di Supabase
          if (mountedRef.current) {
            if (cacheRestoredRef.current) {
              // Jika sebelumnya ada cache, tapi sesi Supabase kosong -> Sesi expired
              setUser(null);
              clearProfileFromLS();
              cacheRestoredRef.current = false;
              toast.info('Sesi Anda telah berakhir. Silakan login kembali.', {
                duration: 5000,
              });
            }
            setIsLoading(false);
          }
        }
      } catch (err) {
        console.error('[Auth] Error getting initial session:', err);
        if (mountedRef.current) {
          setIsLoading(false); // Pastikan loading dimatikan meskipun network error
        }
      }
    }

    initAuth();

    // 3. Pasang onAuthStateChange hanya untuk event dinamis (SIGNED_IN manual & SIGNED_OUT)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mountedRef.current) return;
        console.log('[Auth] Listener event:', event, '| user:', session?.user?.id ?? 'none');

        // Kita abaikan INITIAL_SESSION di sini karena sudah ditangani secara eksplisit & aman oleh initAuth()
        if (event === 'INITIAL_SESSION') return;

        if (session?.user) {
          // Jika login manual sedang berlangsung, kita skip loadProfile (karena handleLogin sudah melakukannya)
          if (loginInProgressRef.current && event === 'SIGNED_IN') {
            loginInProgressRef.current = false;
            setIsLoading(false);
            return;
          }

          // Cukup set session secara sinkron, biarkan useEffect terpisah yang me-load profile asinkron!
          setSupabaseSession(session);
        } else {
          // Event logout (SIGNED_OUT, dll)
          if (mountedRef.current) {
            setSupabaseSession(null);
            setUser(null);
            clearProfileFromLS();
            cacheRestoredRef.current = false;
            setIsLoading(false);
          }
        }
      }
    );

    // Safety net: matikan loading setelah 8 detik jika stuck
    const safetyTimer = setTimeout(() => {
      if (mountedRef.current && isLoading) {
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

  const handleLogin = useCallback(async (email: string, password: string) => {
    try {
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

      saveProfileToLS(profile);
      cacheRestoredRef.current = true;
      if (mountedRef.current) setUser(profile);

      return { success: true, role: profile.role };
    } catch (err: any) {
      loginInProgressRef.current = false;
      console.error('[Auth] login error:', err);
      return { success: false, error: err.message ?? 'Terjadi kesalahan, coba lagi.' };
    }
  }, [loadProfile]);

  const handleLogout = useCallback(async () => {
    clearProfileFromLS();
    cacheRestoredRef.current = false;
    if (mountedRef.current) setUser(null);
    setSupabaseSession(null);

    try {
      await supabase.auth.signOut();
    } catch (err) {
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
