'use client';

import { useAuth } from '@/hooks/useAuth';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { Sidebar } from '@/components/dashboard/sidebar';
import { useState } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';

function headerTitle(role: string | undefined): string {
  if (role === 'student') return 'Dashboard';
  if (role === 'admin') return 'Dashboard Guru';
  if (role === 'super_admin') return 'Dashboard Super Admin';
  return 'Dashboard';
}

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
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-background/80 backdrop-blur-md px-4 md:px-6 py-4">
      <div className="flex items-center gap-4 min-w-0">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden shrink-0">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-[280px] md:w-64">
            <SheetTitle className="sr-only">Navigasi Utama</SheetTitle>
            <div onClick={() => setOpen(false)} className="h-full">
              <Sidebar className="w-full border-r-0 shadow-none" />
            </div>
          </SheetContent>
        </Sheet>
        <div className="min-w-0">
          <h1 className="text-lg md:text-xl font-extrabold tracking-tight text-foreground truncate">
            {headerTitle(user?.role)}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{fullDate}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <ThemeToggle />
        {user && (
          <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary text-sm font-bold border border-primary/20">
            {user.fullName?.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
        )}
      </div>
    </header>
  );
}
