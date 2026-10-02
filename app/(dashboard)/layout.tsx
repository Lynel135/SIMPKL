'use client';

import { useAuth } from '@/hooks/useAuth';
import { Sidebar } from '@/components/dashboard/sidebar';
import { Header } from '@/components/dashboard/header';
import { PageTransition } from '@/components/motion/page-transition';
import { CatLoader } from '@/components/feedback/cat-loader';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [user, isLoading, router]);

  // Tampilkan loading HANYA saat isLoading benar-benar true (menunggu Supabase).
  // Tidak lagi tergantung `mounted` — ini yang menyebabkan stuck loading sebelumnya.
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <CatLoader label="Memuat..." size="sm" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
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
          <div className="mx-auto w-full max-w-7xl p-4 md:p-6 lg:p-8">
            <PageTransition>
              {children}
            </PageTransition>
          </div>
        </div>
      </div>
    </div>
  );
}
