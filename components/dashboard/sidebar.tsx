'use client';

import { useAuth } from '@/hooks/useAuth';
import { LayoutGrid, Users, Map, Settings, LogOut, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: string[];
}

const navItems: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/student',
    icon: <LayoutGrid className="h-5 w-5" />,
    roles: ['student', 'admin', 'super_admin'],
  },
  {
    label: 'Daftar Siswa',
    href: '/admin/students',
    icon: <Users className="h-5 w-5" />,
    roles: ['admin'],
  },
  {
    label: 'Absensi',
    href: '/admin/attendance',
    icon: <Users className="h-5 w-5" />,
    roles: ['admin'],
  },
  {
    label: 'Peta Lokasi',
    href: '/admin/map',
    icon: <Map className="h-5 w-5" />,
    roles: ['admin'],
  },
  {
    label: 'Kelola Lokasi',
    href: '/admin/locations',
    icon: <Map className="h-5 w-5" />,
    roles: ['admin'],
  },
  {
    label: 'Kelola Admin',
    href: '/super-admin/admins',
    icon: <Users className="h-5 w-5" />,
    roles: ['super_admin'],
  },
  {
    label: 'Kelola Lokasi',
    href: '/super-admin/locations',
    icon: <Map className="h-5 w-5" />,
    roles: ['super_admin'],
  },
  {
    label: 'Pengaturan',
    href: '/super-admin/settings',
    icon: <Settings className="h-5 w-5" />,
    roles: ['super_admin'],
  },
];

export function Sidebar({ className }: { className?: string }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!user) return null;

  const filteredItems = navItems.filter(item => item.roles.includes(user.role));

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      window.location.href = '/login';
    } catch (error) {
      console.error(error);
      setIsLoggingOut(false);
    }
  };

  return (
    <div className={cn("w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 h-full flex-shrink-0 flex flex-col", className)}>
      {/* Logo */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 text-white p-2 rounded-lg">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-bold text-gray-900 dark:text-gray-100">SIMPKL</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">Sistem Absensi</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-2">
        {filteredItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <button
              className={cn(
                'w-full flex items-center gap-3 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                pathname.startsWith(item.href)
                  ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          </Link>
        ))}
      </nav>

      {/* User Info & Logout */}
      <div className="border-t border-gray-200 dark:border-gray-800 p-4 space-y-3">
        <div className="px-2">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{user.fullName}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
            {user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : 'Siswa'}
          </p>
        </div>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4 mr-2" />
          )}
          {isLoggingOut ? 'Keluar...' : 'Keluar'}
        </Button>
      </div>
    </div>
  );
}
