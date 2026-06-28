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
          // Ada sesi aktif, update profil dari DB di background
          const profile = await loadProfile(session.user.id);
          if (mountedRef.current) {
            if (profile) {
              setUser(profile);
              saveProfileToLS(profile);
            }
            setIsLoading(false);
          }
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
      async (event, session) => {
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

          // Untuk event SIGNED_IN dinamis lainnya (misal OAuth / refresh session di background)
          const profile = await loadProfile(session.user.id);
          if (mountedRef.current) {
            if (profile) {
              setUser(profile);
              saveProfileToLS(profile);
            }
            setIsLoading(false);
          }
        } else {
          // Event logout (SIGNED_OUT, dll)
          if (mountedRef.current) {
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
