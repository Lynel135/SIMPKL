'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  getTeacherByUserId, 
  getTeacherMonitoringSummary, 
  getTeacherStudentsRecentJournals 
} from '@/lib/api-monitoring';
import { getCurrentDateString, formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  Users, CheckCircle2, AlertCircle, TrendingUp, 
  UserMinus, FileText, ArrowRight, Calendar, Building2 
} from 'lucide-react';
import Link from 'next/link';
import { Teacher, StudentProgressSummary, JournalEntry } from '@/lib/types-monitoring';
import { OverviewCards } from '@/components/dashboard/admin/overview-cards';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TeacherDashboard() {
  const { user } = useAuth();
  
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [summaries, setSummaries] = useState<StudentProgressSummary[]>([]);
  const [recentJournals, setRecentJournals] = useState<JournalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const todayStr = getCurrentDateString();

  useEffect(() => {
    async function loadDashboardData() {
      if (!user) return;
      try {
        const teacherProfile = await getTeacherByUserId(user.id);
        if (teacherProfile) {
          setTeacher(teacherProfile);
          
          const [summaryList, recentList] = await Promise.all([
            getTeacherMonitoringSummary(teacherProfile.id),
            getTeacherStudentsRecentJournals(teacherProfile.id)
          ]);
          
          setSummaries(summaryList);
          setRecentJournals(recentList);
        }
      } catch (error) {
        console.error('Error fetching teacher dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadDashboardData();
  }, [user]);

  // Statistik Dashboard
  const stats = useMemo(() => {
    const totalStudents = summaries.length;
    if (totalStudents === 0) return { total: 0, submitted: 0, missing: 0, rate: 0 };

    const submitted = summaries.filter(s => {
      const todayStatus = s.heatmap.find(d => d.date === todayStr);
      return todayStatus && (
        todayStatus.status === 'GREEN' || 
        todayStatus.status === 'YELLOW' || 
        todayStatus.status === 'BLUE'
      );
    }).length;

    // Cek apakah hari ini weekend/holiday
    const sampleHeatmap = summaries[0]?.heatmap || [];
    const todayDay = sampleHeatmap.find(d => d.date === todayStr);
    const isHolidayOrWeekend = todayDay && (todayDay.isOptionalWeekend || todayDay.event);

    const missing = isHolidayOrWeekend ? 0 : Math.max(0, totalStudents - submitted);
    
    // Rata-rata tingkat penyelesaian
    const totalRates = summaries.reduce((acc, curr) => acc + curr.completionRate, 0);
    const rate = Math.round(totalRates / totalStudents);

    return {
      total: totalStudents,
      submitted,
      missing,
      rate
    };
  }, [summaries, todayStr]);

  // Siswa yang Butuh Perhatian (Urutkan dari alpa terbanyak atau rate terendah)
  const studentsNeedingAttention = useMemo(() => {
    return summaries
      .filter(s => s.missingDays > 0 || s.completionRate < 80)
      .sort((a, b) => b.missingDays - a.missingDays || a.completionRate - b.completionRate)
      .slice(0, 5);
  }, [summaries]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Memuat dasbor guru...</span>
      </div>
    );
  }

  if (!teacher) {
    return (
      <Card className="border-dashed border-2 border-gray-300 dark:border-gray-800">
        <CardContent className="flex flex-col items-center justify-center p-10 text-center space-y-4">
          <div className="bg-yellow-100 p-4 rounded-full text-yellow-600">
            <AlertCircle className="h-10 w-10" />
          </div>
          <CardTitle>Profil Guru Tidak Ditemukan</CardTitle>
          <p className="text-sm text-gray-500 max-w-sm">
            Akun Anda belum terdaftar sebagai Guru Pembimbing di sistem. Silakan hubungi Super Admin.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          Dasbor Monitoring Guru
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Selamat datang, {teacher.fullName} | Jurusan: {teacher.departmentName}
        </p>
      </div>

      {/* STATS LAMA ABSENSI (DI ATAS) */}
      <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold uppercase tracking-wider text-gray-400">
            Ringkasan Absensi Hari Ini (Face ID / GPS)
          </CardTitle>
          <CardDescription className="text-xs">Statistik kehadiran fisik siswa berdasarkan verifikasi foto dan koordinat GPS</CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <OverviewCards />
        </CardContent>
      </Card>

      <div className="border-t border-gray-200 dark:border-gray-800 pt-6 space-y-4">
        <div>
          <h3 className="text-base font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Papan Kegiatan & Jurnal PKL
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">Pantau status laporan jurnal dan heatmap keaktifan siswa</p>
        </div>

        <Tabs defaultValue="monitoring-jurnal" className="w-full">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="monitoring-jurnal" className="text-xs">Ringkasan & Log Jurnal</TabsTrigger>
            <TabsTrigger value="heatmap-keaktifan" className="text-xs">Papan Heatmap Kolektif</TabsTrigger>
          </TabsList>

          {/* Tab 1: Ringkasan Jurnal */}
          <TabsContent value="monitoring-jurnal" className="space-y-6 mt-4 animate-in fade-in duration-300">
            {/* Summary Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Total Siswa */}
              <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Total Bimbingan</p>
                    <h3 className="text-3xl font-extrabold text-gray-900 dark:text-gray-100">{stats.total}</h3>
                    <p className="text-[10px] text-gray-500">Siswa terdaftar</p>
                  </div>
                  <div className="p-3 bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-2xl">
                    <Users className="h-6 w-6" />
                  </div>
                </CardContent>
              </Card>

              {/* Sudah Isi Hari Ini */}
              <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Sudah Isi Hari Ini</p>
                    <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">{stats.submitted}</h3>
                    <p className="text-[10px] text-gray-500">Telah mengirimkan jurnal</p>
                  </div>
                  <div className="p-3 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-2xl">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                </CardContent>
              </Card>

              {/* Belum Isi Hari Ini */}
              <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Alpa Hari Ini</p>
                    <h3 className="text-3xl font-extrabold text-rose-600 dark:text-rose-400">{stats.missing}</h3>
                    <p className="text-[10px] text-gray-500">Siswa belum isi jurnal</p>
                  </div>
                  <div className="p-3 bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 rounded-2xl">
                    <UserMinus className="h-6 w-6" />
                  </div>
                </CardContent>
              </Card>

              {/* Persentase Kelulusan Jurnal */}
              <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Tingkat Keaktifan</p>
                    <h3 className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">{stats.rate}%</h3>
                    <p className="text-[10px] text-gray-500">Rata-rata isi jurnal</p>
                  </div>
                  <div className="p-3 bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-2xl">
                    <TrendingUp className="h-6 w-6" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Siswa Butuh Perhatian */}
              <Card className="lg:col-span-1 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-rose-500" />
                    Siswa Butuh Perhatian
                  </CardTitle>
                  <CardDescription className="text-xs">Siswa bimbingan dengan tingkat keaktifan rendah atau alpa terbanyak</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  {studentsNeedingAttention.length > 0 ? (
                    studentsNeedingAttention.map(s => (
                      <div key={s.id} className="flex items-center justify-between gap-3 p-3 bg-gray-50 dark:bg-gray-900 border border-gray-150 dark:border-gray-850 rounded-xl">
                        <div>
                          <h4 className="font-bold text-sm text-gray-850 dark:text-gray-200">{s.fullName}</h4>
                          <p className="text-xs text-gray-500">{s.class}</p>
                          <p className="text-[10px] text-gray-450 italic mt-0.5">{s.companyName}</p>
                        </div>
                        <div className="text-right space-y-1">
                          <Badge variant="outline" className="bg-rose-50 dark:bg-rose-950/20 text-rose-600 border-rose-200 text-[10px] font-semibold px-2 py-0.5">
                            {s.missingDays} Hari Alpa
                          </Badge>
                          <p className="text-xs font-bold text-gray-600 dark:text-gray-400">{s.completionRate}% Aktif</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-gray-400 text-sm flex flex-col items-center justify-center gap-2">
                      <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                      <p>Semua siswa bimbingan terpantau aktif!</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Activities Feed */}
              <Card className="lg:col-span-2 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    Aktivitas Jurnal Terbaru
                  </CardTitle>
                  <CardDescription className="text-xs">Feed kiriman jurnal harian siswa secara real-time</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto max-h-[360px] space-y-4">
                  {recentJournals.length > 0 ? (
                    <div className="relative pl-4 border-l-2 border-gray-200 dark:border-gray-800 space-y-4">
                      {recentJournals.map((entry) => (
                        <div key={entry.id} className="relative group">
                          <div className={cn(
                            "absolute -left-[23px] top-1.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-950",
                            entry.status === 'present' && "bg-emerald-500",
                            entry.status === 'leave' && "bg-amber-400",
                            entry.status === 'sick' && "bg-sky-500"
                          )}></div>
                          <div className="flex justify-between items-start gap-4">
                            <div>
                              <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                {entry.studentName}
                                <Badge variant="secondary" className={cn(
                                  "ml-2 text-[9px] font-semibold capitalize px-1.5 py-0.5",
                                  entry.status === 'present' && "bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400",
                                  entry.status === 'leave' && "bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400",
                                  entry.status === 'sick' && "bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400"
                                )}>
                                  {entry.status === 'present' && 'Hadir'}
                                  {entry.status === 'leave' && 'Izin'}
                                  {entry.status === 'sick' && 'Sakit'}
                                </Badge>
                              </h4>
                              <p className="text-[10px] text-gray-500">{formatDateIndonesian(entry.entryDate)}</p>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2 italic">
                                "{entry.timelineText}"
                              </p>
                            </div>
                            <Link href={`/student/journal/${entry.id}`}>
                              <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 text-[10px] h-7 px-1.5 cursor-pointer">
                                Lihat Detail <ArrowRight className="h-3 w-3 ml-1" />
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      Belum ada aktivitas jurnal masuk dari siswa bimbingan.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Tab 2: Heatmap Keaktifan */}
          <TabsContent value="heatmap-keaktifan" className="mt-4 animate-in fade-in duration-300">
            {/* Heatmap Overview (Papan Keaktifan Siswa) */}
            <Card className="border border-gray-200 dark:border-gray-800 shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between space-y-2 sm:space-y-0">
                <div>
                  <CardTitle className="text-base">Papan Keaktifan Jurnal Siswa</CardTitle>
                  <CardDescription className="text-xs">Pemantauan heatmap log kontribusi seluruh siswa bimbingan</CardDescription>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-gray-500 flex-wrap">
                  <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-emerald-500 rounded-sm"></div><span>Hadir</span></div>
                  <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-rose-500 rounded-sm"></div><span>Alpa</span></div>
                  <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-amber-400 rounded-sm"></div><span>Izin</span></div>
                  <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-sky-500 rounded-sm"></div><span>Sakit</span></div>
                  <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-gray-200 dark:bg-gray-850 rounded-sm"></div><span>Libur</span></div>
                </div>
              </CardHeader>
              <CardContent>
                {summaries.length > 0 ? (
                  <div className="space-y-5">
                    {summaries.map(s => (
                      <div key={s.id} className="flex flex-col sm:flex-row sm:items-center gap-4 py-3 border-b border-gray-100 dark:border-gray-900 last:border-0">
                        <div className="w-full sm:w-48 flex-shrink-0">
                          <Link href="/admin/students" className="hover:underline">
                            <h4 className="font-bold text-sm text-gray-800 dark:text-gray-200">{s.fullName}</h4>
                          </Link>
                          <p className="text-xs text-gray-500">{s.class}</p>
                          <p className="text-[10px] text-gray-405 font-semibold truncate max-w-xs">{s.companyName}</p>
                        </div>

                        {/* Render compact student heatmap row */}
                        <div className="flex-1 flex gap-0.5 overflow-x-auto py-1">
                          {s.heatmap.map((day) => (
                            <TooltipProvider key={day.date}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div
                                    className={cn(
                                      "w-3 h-3 rounded-sm flex-shrink-0 cursor-pointer transition-transform hover:scale-125",
                                      day.status === 'GREEN' && 'bg-emerald-500',
                                      day.status === 'RED' && 'bg-rose-500',
                                      day.status === 'YELLOW' && 'bg-amber-400',
                                      day.status === 'BLUE' && 'bg-sky-500',
                                      day.status === 'GRAY' && 'bg-gray-200 dark:bg-gray-800',
                                      day.status === 'DARK_GRAY' && 'bg-gray-100 dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-800'
                                    )}
                                  />
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="text-xs space-y-0.5">
                                    <p className="font-bold">{s.fullName}</p>
                                    <p className="text-gray-600 dark:text-gray-400">{formatDateIndonesian(day.date)}</p>
                                    <p className="capitalize">
                                      Status: <span className="font-bold">
                                        {day.status === 'GREEN' && 'Hadir (Jurnal Terisi)'}
                                        {day.status === 'RED' && 'Alpa (Belum Isi)'}
                                        {day.status === 'YELLOW' && 'Izin'}
                                        {day.status === 'BLUE' && 'Sakit'}
                                        {day.status === 'GRAY' && (day.event ? `Libur: ${day.event.title}` : day.isOptionalWeekend ? 'Akhir Pekan (Opsional)' : 'Libur')}
                                        {day.status === 'DARK_GRAY' && 'Di Luar Periode PKL'}
                                      </span>
                                    </p>
                                    {day.entry?.notes && <p className="italic text-gray-400 mt-1 max-w-xs truncate">Alasan: {day.entry.notes}</p>}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ))}
                        </div>

                        <div className="text-right flex-shrink-0 flex items-center justify-between sm:block gap-4">
                          <span className="text-xs text-gray-500 block sm:inline">Persentase</span>
                          <span className={cn(
                            "font-bold text-sm block sm:inline",
                            s.completionRate >= 80 ? "text-emerald-600 dark:text-emerald-400" : s.completionRate >= 50 ? "text-amber-500" : "text-rose-600 dark:text-rose-400"
                          )}>
                            {s.completionRate}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-500 text-sm">
                    Tidak ada data bimbingan untuk ditampilkan.
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
