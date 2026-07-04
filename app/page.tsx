'use client';

import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import MAINTENANCE_MODE from '@/config/maintenance';

export default function Home() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      // Cek maintenance mode dulu
      if (MAINTENANCE_MODE) {
        router.replace('/maintenance');
        return;
      }

      // Routing normal
      const destination = user
        ? (user.role === 'student' ? '/student' : user.role === 'admin' ? '/admin' : '/super-admin')
        : '/login';
      router.replace(destination);
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-gray-600">Memuat...</div>
    </div>
  );
}