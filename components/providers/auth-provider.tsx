'use client';

import React, { createContext, useEffect, useState, useCallback } from 'react';
import { User } from '@/lib/types';
import { supabase } from '@/lib/supabase/client';
import { getUserById } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: string }>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUserProfile = useCallback(async (userId: string): Promise<User | null> => {
    try {
      const publicUser = await getUserById(userId);
      return publicUser ?? null;
    } catch (err) {
      console.error('[AuthProvider] Error loading user profile:', err);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // Gunakan onAuthStateChange sebagai satu-satunya sumber kebenaran.
    // Supabase secara otomatis mengelola session dari cookie/localStorage-nya sendiri.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      console.log('[AuthProvider] Auth event:', event);

      if (session?.user) {
        const profile = await loadUserProfile(session.user.id);
        if (mounted) {
          setUser(profile);
          setIsLoading(false);
        }
      } else {
        if (mounted) {
          setUser(null);
          setIsLoading(false);
        }
      }
    });

    // Fallback: jika event INITIAL_SESSION tidak terpicu dalam 4 detik,
    // paksa loading selesai agar user tidak stuck.
    const fallbackTimer = setTimeout(async () => {
      if (!mounted) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session && mounted) {
        setUser(null);
        setIsLoading(false);
      }
    }, 4000);

    return () => {
      mounted = false;
      clearTimeout(fallbackTimer);
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const handleLogin = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      if (data.user) {
        const profile = await loadUserProfile(data.user.id);
        if (profile) {
          setUser(profile);
          return { success: true, role: profile.role };
        }
        return { success: false, error: 'Profil user tidak ditemukan di database' };
      }
      return { success: false, error: 'User tidak ditemukan' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Terjadi kesalahan saat login' };
    }
  }, [loadUserProfile]);

  const handleLogout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('[AuthProvider] Error during logout:', error);
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isLoading,
      isAuthenticated: !!user,
      login: handleLogin,
      logout: handleLogout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
