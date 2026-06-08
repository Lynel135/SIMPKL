'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getSuperAdminDashboardStats, SuperAdminStats } from '@/lib/api-monitoring';
import { cn } from '@/lib/utils';
import { 
  Building2, Users, CalendarRange, FileSpreadsheet, 
  TrendingUp, GraduationCap, LayoutGrid, CalendarDays, MapPin
} from 'lucide-react';
import { getAllUsers, getAllLocations } from '@/lib/api';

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
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Memuat dasbor super admin...</span>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          Dasbor Super Admin
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Pantau statistika keaktifan PKL tingkat sekolah dan lintas jurusan
        </p>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
        {/* Total Pengguna */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Pengguna</p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">{totalUsers}</h3>
            </div>
            <div className="p-2 bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Lokasi PKL */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Lokasi PKL</p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">{totalLocations}</h3>
            </div>
            <div className="p-2 bg-green-100 dark:bg-green-950 text-green-600 dark:text-green-400 rounded-xl">
              <MapPin className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Jurusan */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Jurusan</p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">{stats.departmentCount}</h3>
            </div>
            <div className="p-2 bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl">
              <GraduationCap className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Guru */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Guru Pembimbing</p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">{stats.teacherCount}</h3>
            </div>
            <div className="p-2 bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Siswa */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Siswa Magang</p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">{stats.studentCount}</h3>
            </div>
            <div className="p-2 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Jurnal */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Jurnal Masuk</p>
              <h3 className="text-2xl font-extrabold text-emerald-650 dark:text-emerald-400">{stats.entryCount}</h3>
            </div>
            <div className="p-2 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Kalender */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Kalender Libur</p>
              <h3 className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">{stats.eventCount}</h3>
            </div>
            <div className="p-2 bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 rounded-xl">
              <CalendarDays className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lintas Jurusan Table */}
      <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            Statistik dan Performa Lintas Jurusan
          </CardTitle>
          <CardDescription className="text-xs">Tinjauan guru, siswa, dan tingkat penyelesaian jurnal per jurusan</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {stats.departments.length > 0 ? (
            <Table>
              <TableHeader className="bg-gray-50 dark:bg-gray-900/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3 pl-6">Nama Jurusan</TableHead>
                  <TableHead className="font-semibold text-xs py-3">Jumlah Guru</TableHead>
                  <TableHead className="font-semibold text-xs py-3">Jumlah Siswa</TableHead>
                  <TableHead className="font-semibold text-xs py-3">Tingkat Keaktifan Jurnal</TableHead>
                  <TableHead className="font-semibold text-xs py-3 pr-6 text-right">Status Performa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.departments.map((dept) => (
                  <TableRow key={dept.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6 flex items-center gap-2">
                      <GraduationCap className="h-4.5 w-4.5 text-gray-400" />
                      <span>{dept.name}</span>
                    </TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-gray-650 dark:text-gray-300">
                      {dept.teacherCount} Guru
                    </TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-gray-650 dark:text-gray-300">
                      {dept.studentCount} Siswa
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="space-y-1.5 max-w-[150px]">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span>Rata-rata</span>
                          <span>{dept.completionRate}%</span>
                        </div>
                        <Progress value={dept.completionRate} className="h-1.5 bg-gray-100 dark:bg-gray-800" />
                      </div>
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <Badge className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full border",
                        dept.completionRate >= 80 && "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900",
                        dept.completionRate >= 50 && dept.completionRate < 80 && "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-450 border-amber-200 dark:border-amber-900",
                        dept.completionRate < 50 && "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-450 border-rose-200 dark:border-rose-900"
                      )}>
                        {dept.completionRate >= 80 ? 'Sangat Baik' : dept.completionRate >= 50 ? 'Cukup' : 'Perlu Perhatian'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-gray-400 text-sm">Belum ada data jurusan untuk ditampilkan.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
