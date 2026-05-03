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
        console.log("[AuthProvider] Checking local storage for token first...");
        
        let localTokenValid = false;
        let localUserId = null;
        
        if (typeof window !== 'undefined') {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
              try {
                const tokenStr = localStorage.getItem(key);
                if (tokenStr) {
                  const parsed = JSON.parse(tokenStr);
                  if (parsed && parsed.expires_at && parsed.user?.id) {
                    const expiresAt = parsed.expires_at * 1000;
                    if (Date.now() < expiresAt) {
                      localTokenValid = true;
                      localUserId = parsed.user.id;
                      console.log("[AuthProvider] Found valid token in local storage for user:", localUserId);
                    } else {
                      console.log("[AuthProvider] Token in local storage has expired.");
                      clearLocalSupabaseTokens();
                    }
                  }
                }
              } catch (e) {
                console.error("[AuthProvider] Error parsing local token:", e);
              }
              break;
            }
          }
        }

        if (localTokenValid && localUserId) {
          const publicUser = await getUserById(localUserId);
          if (publicUser) {
            console.log("[AuthProvider] User profile loaded from local token:", publicUser.email);
            if (mounted) {
              setUser(publicUser);
              setIsLoading(false);
            }
            return;
          } else {
             console.warn("[AuthProvider] User from local token not found in database, clearing.");
             clearLocalSupabaseTokens();
          }
        }

        console.log("[AuthProvider] Fetching session from Supabase fallback...");
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("[AuthProvider] Error getting session:", error);
          if (mounted) setIsLoading(false);
          return;
        }

        if (session?.user) {
          console.log("[AuthProvider] Session found for user ID:", session.user.id);
          const publicUser = await getUserById(session.user.id);
          if (publicUser) {
            console.log("[AuthProvider] User profile loaded:", publicUser.email);
            if (mounted) setUser(publicUser);
          } else {
            console.warn("[AuthProvider] User not found in database, clearing ghost session.");
            if (mounted) setUser(null);
            clearLocalSupabaseTokens();
          }
        } else {
          console.log("[AuthProvider] No active session found.");
        }
      } catch (err) {
        console.error("[AuthProvider] Unexpected error getting session:", err);
        clearLocalSupabaseTokens();
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("[AuthProvider] Auth state changed. Event:", event);
      if (session?.user) {
         try {
           const publicUser = await getUserById(session.user.id);
           if (publicUser) {
             if (mounted) {
               setUser(publicUser);
               setIsLoading(false);
             }
           } else {
             console.warn("[AuthProvider] onAuthStateChange: User not found in database.");
             if (mounted) {
               setUser(null);
               setIsLoading(false);
             }
             clearLocalSupabaseTokens();
           }
         } catch (err) {
           console.error("[AuthProvider] Error fetching user on auth change:", err);
           if (mounted) {
             setUser(null);
             setIsLoading(false);
           }
           clearLocalSupabaseTokens();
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
      console.log("[AuthProvider] Calling signInWithPassword for email:", email);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        console.error("[AuthProvider] signInWithPassword error:", error.message);
        throw error;
      }
      
      if (data.user) {
        const publicUser = await getUserById(data.user.id);
        if (publicUser) {
          setUser(publicUser);
          return { success: true, role: publicUser.role };
        } else {
          return { success: false, error: 'Profil user tidak ditemukan di database' };
        }
      }
      return { success: false, error: 'User tidak ditemukan' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Terjadi kesalahan saat login' };
    }
  }, []);

  // Helper untuk membersihkan local storage secara manual
  const clearLocalSupabaseTokens = () => {
    try {
      if (typeof window !== 'undefined') {
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(k => {
          console.log("[AuthProvider] Manually removing local token:", k);
          localStorage.removeItem(k);
        });
      }
    } catch (e) {
      console.error("[AuthProvider] Error clearing local tokens:", e);
    }
  };

  const handleLogout = useCallback(async () => {
    try {
      console.log("[AuthProvider] Attempting logout...");
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn("[AuthProvider] Supabase signOut returned error (usually invalid session). Forcing local cleanup.", error);
      } else {
        console.log("[AuthProvider] Supabase signOut successful.");
      }
    } catch (error) {
      console.error("[AuthProvider] Unexpected error logging out:", error);
    } finally {
      clearLocalSupabaseTokens();
      setUser(null);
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
