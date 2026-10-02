'use client';

import { useAuth } from '@/hooks/useAuth';
import {
  LayoutGrid,
  Users,
  Settings,
  LogOut,
  Loader2,
  FileText,
  BookOpen,
  Calendar,
  CalendarDays,
  GraduationCap,
  Trophy,
  Map,
  User,
  Key,
  CheckSquare,
  MapPin,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: string[];
  group: 'student' | 'guru' | 'superadmin' | 'shared';
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/student', icon: <LayoutGrid className="h-4 w-4" />, roles: ['student'], group: 'student' },
  { label: 'Isi Jurnal', href: '/student/journal/new', icon: <FileText className="h-4 w-4" />, roles: ['student'], group: 'student' },
  { label: 'Reward & Lencana', href: '/student/rewards', icon: <Trophy className="h-4 w-4" />, roles: ['student'], group: 'student' },

  { label: 'Dashboard Guru', href: '/admin', icon: <LayoutGrid className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Template Jurnal', href: '/admin/templates', icon: <BookOpen className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Periode PKL', href: '/admin/periods', icon: <Calendar className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Monitoring PKL', href: '/admin/monitoring', icon: <FileText className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Daftar Siswa', href: '/admin/students', icon: <Users className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Absensi', href: '/admin/attendance', icon: <CheckSquare className="h-4 w-4" />, roles: ['admin', 'super_admin'], group: 'guru' },
  { label: 'Peta Lokasi', href: '/admin/map', icon: <Map className="h-4 w-4" />, roles: ['admin'], group: 'guru' },
  { label: 'Kelola Lokasi', href: '/admin/locations', icon: <MapPin className="h-4 w-4" />, roles: ['admin'], group: 'guru' },

  { label: 'Dashboard Super Admin', href: '/super-admin', icon: <LayoutGrid className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kelola Jurusan', href: '/super-admin/departments', icon: <GraduationCap className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kelola Guru', href: '/super-admin/teachers', icon: <Users className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kelola Siswa', href: '/super-admin/students', icon: <Users className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kalender Global', href: '/super-admin/calendar', icon: <CalendarDays className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kelola Admin', href: '/super-admin/admins', icon: <Users className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Entry Jurnal Massal', href: '/super-admin/mass-journal', icon: <FileText className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Absen Massal', href: '/super-admin/mass-attendance', icon: <CheckSquare className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Kelola Lokasi', href: '/super-admin/locations', icon: <Map className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Pengaturan', href: '/super-admin/settings', icon: <Settings className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },
  { label: 'Ubah Password User', href: '/super-admin/change-password', icon: <Key className="h-4 w-4" />, roles: ['super_admin'], group: 'superadmin' },

  { label: 'Profil Saya', href: '/profile', icon: <User className="h-4 w-4" />, roles: ['student', 'admin', 'super_admin'], group: 'shared' },
];

export function Sidebar({ className }: { className?: string }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!user) return null;

  const filteredItems = navItems.filter((item) => item.roles.includes(user.role));

  const groupLabel: Record<NavItem['group'], string> = {
    student: 'Siswa',
    guru: 'Guru Pembimbing',
    superadmin: 'Super Admin',
    shared: '',
  };

  // Kelompokkan item agar ada kicker per seksi
  const grouped: { group: NavItem['group']; items: NavItem[] }[] = [];
  for (const item of filteredItems) {
    const last = grouped[grouped.length - 1];
    if (last && last.group === item.group) {
      last.items.push(item);
    } else {
      grouped.push({ group: item.group, items: [item] });
    }
  }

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
    <div
      className={cn(
        'w-64 bg-sidebar text-sidebar-foreground border-r border-sidebar-border h-full flex-shrink-0 flex flex-col shadow-sm',
        className,
      )}
    >
      {/* Logo */}
      <div className="p-5 border-b border-sidebar-border flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <LayoutGrid className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-sm font-extrabold tracking-tight text-sidebar-foreground">
            SIMPKL
          </h1>
          <p className="text-[11px] font-medium text-sidebar-foreground/70">
            Monitoring PKL
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {grouped.map((sec) => (
          <div key={sec.group} className="space-y-1">
            {groupLabel[sec.group] && (
              <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {groupLabel[sec.group]}
              </p>
            )}
            {sec.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/student' &&
                  item.href !== '/admin' &&
                  item.href !== '/super-admin' &&
                  item.href !== '/profile' &&
                  pathname.startsWith(item.href));

              return (
                <Link key={item.label + '-' + item.href} href={item.href}>
                  <button
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer text-left border',
                      isActive
                        ? 'bg-primary/10 text-primary border-primary/20 shadow-sm'
                        : 'text-sidebar-foreground/80 border-transparent hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:border-sidebar-border',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-lg border shrink-0',
                        isActive
                          ? 'bg-primary text-primary-foreground border-transparent'
                          : 'bg-sidebar-accent text-sidebar-foreground/60 border-sidebar-border',
                      )}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Info & Logout */}
      <div className="border-t border-sidebar-border p-4 space-y-3 bg-sidebar-accent/30">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground text-sm font-bold">
            {user.fullName?.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-sidebar-foreground truncate">
              {user.fullName}
            </p>
            <p className="text-[11px] text-muted-foreground capitalize">
              {user.role === 'super_admin'
                ? 'Super Admin'
                : user.role === 'admin'
                  ? 'Guru Pembimbing'
                  : 'Siswa'}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="w-full justify-start cursor-pointer bg-card"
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
