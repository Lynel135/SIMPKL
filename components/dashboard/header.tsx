'use client';

import { useAuth } from '@/hooks/useAuth';
import { formatDateIndonesian } from '@/lib/helpers';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { Sidebar } from '@/components/dashboard/sidebar';
import { useState } from 'react';

import { ThemeToggle } from '@/components/theme-toggle';

export function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const today = new Date();
  const dayName = today.toLocaleDateString('id-ID', { weekday: 'long' });
  const datePart = today.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const fullDate = `${dayName.charAt(0).toUpperCase() + dayName.slice(1)}, ${datePart}`;

  return (
    <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 md:px-8 py-4 md:py-6 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden shrink-0">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SheetTitle className="sr-only">Navigasi Utama</SheetTitle>
            <div onClick={() => setOpen(false)} className="h-full">
              <Sidebar className="w-full border-r-0" />
            </div>
          </SheetContent>
        </Sheet>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-gray-100">
            {user?.role === 'student' ? 'Dashboard' : 'Admin Dashboard'}
          </h1>
          <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400 mt-1">{fullDate}</p>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <ThemeToggle />
      </div>
    </div>
  );
}
