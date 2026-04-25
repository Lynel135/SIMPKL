'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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

  useEffect(() => {
    let mounted = true;

    const getSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("Error getting session:", error);
          if (mounted) setIsLoading(false);
          return;
        }

        if (session?.user) {
          const publicUser = await getUserById(session.user.id);
          if (mounted) setUser(publicUser);
        }
      } catch (err) {
        console.error("Unexpected error getting session:", err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
         try {
           const publicUser = await getUserById(session.user.id);
           if (mounted) {
             setUser(publicUser);
             setIsLoading(false);
           }
         } catch (err) {
           console.error("Error fetching user on auth change:", err);
           if (mounted) {
             setUser(null);
             setIsLoading(false);
           }
         }
      } else {
         if (mounted) {
           setUser(null);
           setIsLoading(false);
         }
      }
    });

    // Safety timeout: If Supabase auth gets stuck (common on new tabs with token refresh locks),
    // force the loading state to false after 3 seconds so the user isn't stuck forever.
    const loadingTimeout = setTimeout(() => {
      if (mounted) {
        setIsLoading(false);
      }
    }, 3000);

    return () => {
      mounted = false;
      clearTimeout(loadingTimeout);
      subscription.unsubscribe();
    };
  }, []);

  const handleLogin = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      
      if (data.user) {
        const publicUser = await getUserById(data.user.id);
        setUser(publicUser);
        return { success: true, role: publicUser?.role };
      }
      return { success: false, error: 'User tidak ditemukan' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Terjadi kesalahan saat login' };
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
    } catch (error) {
      console.error("Error logging out:", error);
    }
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login: handleLogin,
    logout: handleLogout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
