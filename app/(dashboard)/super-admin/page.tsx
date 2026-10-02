'use client';

import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getSuperAdminDashboardStats, SuperAdminStats } from '@/lib/api-monitoring';
import { cn } from '@/lib/utils';
import { 
  Users, FileSpreadsheet, 
  GraduationCap, CalendarDays, MapPin
} from 'lucide-react';
import { getAllUsers, getAllLocations } from '@/lib/api';
import { PageHeader } from '@/components/dashboard/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { TableShell } from '@/components/dashboard/table-shell';
import { IconTile } from '@/components/icons/brand-icon';
import { motion } from 'framer-motion';
import { staggerContainer } from '@/lib/animations';

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalLocations, setTotalLocations] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [monitoringStats, fetchedUsers, fetchedLocations] = await Promise.all([
          getSuperAdminDashboardStats(),
          getAllUsers(),
          getAllLocations()
        ]);
        setStats(monitoringStats);
        setTotalUsers(fetchedUsers.length);
        setTotalLocations(fetchedLocations.length);
      } catch (error) {
        console.error('Error loading super admin dashboard stats:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (isLoading) {
    return <CatLoader label="Memuat dasbor super admin..." fullScreen />;
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dasbor Super Admin"
        description="Pantau statistika keaktifan PKL tingkat sekolah dan lintas jurusan"
        kicker="Manajemen Sekolah"
      />

      {/* Grid responsif dengan hierarki: kartu pengguna lebih dominan */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={staggerContainer(0.08)}
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4"
      >
        <StatCard
          label="Total Pengguna"
          value={totalUsers}
          accent="brand"
          hero
          className="col-span-2 sm:col-span-1 lg:col-span-2"
          icon={
            <IconTile tone="brand" size="lg">
              <Users className="h-6 w-6" />
            </IconTile>
          }
        />
        <StatCard
          label="Siswa Magang"
          value={stats.studentCount}
          accent="success"
          icon={
            <IconTile tone="success">
              <Users className="h-5 w-5" />
            </IconTile>
          }
        />
        <StatCard
          label="Guru Pembimbing"
          value={stats.teacherCount}
          accent="brand"
          icon={
            <IconTile tone="brand">
              <Users className="h-5 w-5" />
            </IconTile>
          }
        />
        <StatCard
          label="Jurnal Masuk"
          value={stats.entryCount}
          accent="brand"
          icon={
            <IconTile tone="brand">
              <FileSpreadsheet className="h-5 w-5" />
            </IconTile>
          }
        />
        <StatCard
          label="Lokasi PKL"
          value={totalLocations}
          accent="info"
          icon={
            <IconTile tone="info">
              <MapPin className="h-5 w-5" />
            </IconTile>
          }
        />
        <StatCard
          label="Total Jurusan"
          value={stats.departmentCount}
          accent="info"
          icon={
            <IconTile tone="info">
              <GraduationCap className="h-5 w-5" />
            </IconTile>
          }
        />
        <StatCard
          label="Kalender Libur"
          value={stats.eventCount}
          accent="warning"
          icon={
            <IconTile tone="warning">
              <CalendarDays className="h-5 w-5" />
            </IconTile>
          }
        />
      </motion.div>

      {/* Lintas Jurusan Table */}
      <TableShell
        title="Statistik dan Performa Lintas Jurusan"
        description="Tinjauan guru, siswa, dan tingkat penyelesaian jurnal per jurusan"
      >
        {stats.departments.length > 0 ? (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Jurusan</TableHead>
                <TableHead className="font-semibold text-xs py-3.5">Jumlah Guru</TableHead>
                <TableHead className="font-semibold text-xs py-3.5">Jumlah Siswa</TableHead>
                <TableHead className="font-semibold text-xs py-3.5">Tingkat Keaktifan Jurnal</TableHead>
                <TableHead className="font-semibold text-xs py-3.5 pr-6 text-right">Status Performa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.departments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-bold text-sm py-4 pl-6 flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-muted-foreground" />
                    <span>{dept.name}</span>
                  </TableCell>
                  <TableCell className="text-sm py-4 font-semibold text-foreground">
                    {dept.teacherCount} Guru
                  </TableCell>
                  <TableCell className="text-sm py-4 font-semibold text-foreground">
                    {dept.studentCount} Siswa
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="space-y-1.5 max-w-[150px]">
                      <div className="flex justify-between text-[10px] font-bold">
                        <span>Rata-rata</span>
                        <span className="text-primary">{dept.completionRate}%</span>
                      </div>
                      <Progress value={dept.completionRate} className="h-1.5 bg-muted" />
                    </div>
                  </TableCell>
                  <TableCell className="py-4 text-right pr-6">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold px-2.5 py-0.5 rounded-full border",
                        dept.completionRate >= 80 && "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
                        dept.completionRate >= 50 && dept.completionRate < 80 && "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
                        dept.completionRate < 50 && "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900"
                      )}
                    >
                      {dept.completionRate >= 80 ? 'Sangat Baik' : dept.completionRate >= 50 ? 'Cukup' : 'Perlu Perhatian'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-12 text-muted-foreground text-sm">
            Belum ada data jurusan untuk ditampilkan.
          </div>
        )}
      </TableShell>
    </div>
  );
}
