'use client';

import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function Home() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      const destination = user 
        ? (user.role === 'student' ? '/student' : user.role === 'admin' ? '/admin' : '/super-admin')
        : '/login';
        
      // Use router.replace for Next.js navigation
      router.replace(destination);
      
      // Fallback to force redirect if Next.js router gets stuck (prevents infinite loading)
      const timeoutId = setTimeout(() => {
        if (window.location.pathname === '/') {
          window.location.replace(destination);
        }
      }, 1000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-gray-600">Memuat...</div>
    </div>
  );
}
