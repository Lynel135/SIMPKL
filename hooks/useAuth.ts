'use client';

import { useCallback, useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { supabase } from '@/lib/supabase/client';
import { getUserById } from '@/lib/api';

interface UseAuthReturn {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: string }>;
  logout: () => Promise<void>;
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initial fetch
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const publicUser = await getUserById(session.user.id);
        setUser(publicUser);
      }
      setIsLoading(false);
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
         const publicUser = await getUserById(session.user.id);
         setUser(publicUser);
      } else {
         setUser(null);
      }
    });

    return () => {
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
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    login: handleLogin,
    logout: handleLogout,
  };
}
