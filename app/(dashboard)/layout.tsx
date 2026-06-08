'use client';

import { useAuth } from '@/hooks/useAuth';
import { Sidebar } from '@/components/dashboard/sidebar';
import { Header } from '@/components/dashboard/header';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isLoading && mounted && !user) {
      router.replace('/login');
    }

    if (user && mounted) {
      // Trigger pengecekan auto alpha (absent) jika lewat jam 16:00
      import('@/lib/api').then(({ processAutoAlpha }) => {
        processAutoAlpha().catch(console.error);
      });
    }
  }, [user, isLoading, mounted, router]);

  if (isLoading || !mounted) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-gray-600">Memuat...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Sidebar - Desktop */}
      <div className="hidden md:flex h-full">
        <Sidebar />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden w-full">
        {/* Header */}
        <Header />

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
