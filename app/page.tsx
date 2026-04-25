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
        
      // Use native browser redirect to bypass Next.js client router bugs on initial load
      window.location.replace(destination);
    }
  }, [user, isLoading]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-gray-600">Memuat...</div>
    </div>
  );
}
