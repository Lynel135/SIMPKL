'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { MotionButton, MotionCard } from '@/components/motion/primitives';
import { fadeUp, staggerContainer, tapScale } from '@/lib/animations';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  getStudentByUserId, 
  getStudentPKLAssignment, 
  getStudentHeatmapData, 
  getJournalEntriesForStudent,
  getStudentSupervisors
} from '@/lib/api-monitoring';
import { getAttendanceByStudentAndDate } from '@/lib/api'; // Dari absensi sebelumnya
import { getCurrentDateString, formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import {
  Calendar, Building2, User, FileText, CheckCircle2, 
  XCircle, AlertCircle, Clock, HeartPulse, ArrowRight,
  LogIn, LogOut, MapPin, Activity, Printer
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { exportStudentToPDF } from '@/lib/export';
import { statusMap, getStatus } from '@/lib/status-map';
import { FaIcon } from '@/components/icons/brand-icon';
import { faBuilding, faGraduationCap, faCalendarDay, faFire, faTrophy } from '@fortawesome/free-solid-svg-icons';
import { CatLoader } from '@/components/feedback/cat-loader';
import { useStudentRewards } from '@/hooks/use-student-rewards';
import { TierCelebration } from '@/components/dashboard/student/tier-celebration';

// Komponen absensi web sebelumnya
import { AttendanceSummary } from '@/components/dashboard/student/attendance-summary';
import { AttendanceTable } from '@/components/dashboard/student/attendance-table';
import { AttendanceHistory } from '@/components/dashboard/student/attendance-history';
import { CheckInModal } from '@/components/dashboard/student/check-in-modal';
import { CheckOutModal } from '@/components/dashboard/student/check-out-modal';
import { Student, PKLAssignment, HeatmapDay, JournalEntry, Teacher, StudentProgressSummary } from '@/lib/types-monitoring';
import { Attendance } from '@/lib/types';

export default function StudentDashboard() {
  const { user } = useAuth();
  
  // States untuk absensi lama
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // States untuk monitoring baru
  const [student, setStudent] = useState<Student | null>(null);
  const [assignment, setAssignment] = useState<PKLAssignment | null>(null);
  const [heatmapData, setHeatmapData] = useState<HeatmapDay[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [pageOffset, setPageOffset] = useState(0);
  const [hasMoreEntries, setHasMoreEntries] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [supervisors, setSupervisors] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const todayStr = getCurrentDateString();

  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      try {
        // Ambil data absensi harian
        const att = await getAttendanceByStudentAndDate(user.id, todayStr);
        setTodayAttendance(att);

        // Ambil profil siswa PKL & penugasan
        const studentProfile = await getStudentByUserId(user.id);
        if (studentProfile) {
          setStudent(studentProfile);
          
          // Ambil daftar guru pembimbing ganda
          const sups = await getStudentSupervisors(user.id);
          setSupervisors(sups);
          
          const pklAssign = await getStudentPKLAssignment(studentProfile.id);
          if (pklAssign) {
            setAssignment(pklAssign);
            
            const hmData = await getStudentHeatmapData(studentProfile.id, user.id, pklAssign.startDate, pklAssign.endDate);
            setHeatmapData(hmData);
          }
          
          const journalEntries = await getJournalEntriesForStudent(studentProfile.id, 15, 0);
          setEntries(journalEntries);
          setPageOffset(0);
          if (journalEntries.length < 15) {
            setHasMoreEntries(false);
          } else {
            setHasMoreEntries(true);
          }
        }
      } catch (error) {
        console.error('Error fetching student dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, [user, refreshKey]);

  // Cari apakah hari ini sudah isi jurnal
  const todayEntry = useMemo(() => {
    return entries.find(e => e.entryDate === todayStr);
  }, [entries, todayStr]);

  // Hitung progres PKL
  const progressStats = useMemo(() => {
    if (!heatmapData.length) return { completed: 0, total: 0, percent: 0, remaining: 0 };
    
    const today = new Date();
    today.setHours(0,0,0,0);
    
    let completed = 0;
    heatmapData.forEach(day => {
      const dayDate = new Date(day.date);
      if (dayDate > today) return;

      if (day.status === 'GREEN') {
        completed++;
      } else if (day.status === 'GRAY') {
        if (day.entry && day.entry.status === 'present') completed++;
      }
    });

    const totalDays = heatmapData.length;
    const completedPercentage = totalDays > 0 ? Math.round((completed / totalDays) * 100) : 0;
    const remaining = Math.max(0, totalDays - completed);

    return {
      completed,
      total: totalDays,
      percent: completedPercentage,
      remaining
    };
  }, [heatmapData]);

  // Kelompokkan heatmap menjadi kolom minggu
  const heatmapColumns = useMemo(() => {
    if (!heatmapData.length) return [];
    
    const padded: (HeatmapDay | null)[] = [];
    const startDayOfWeek = new Date(heatmapData[0].date).getDay();
    
    for (let i = 0; i < startDayOfWeek; i++) {
      padded.push(null);
    }
    padded.push(...heatmapData);

    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [heatmapData]);

  // Reward (XP/tier/streak) — dihitung client-side dari heatmap + attendance
  const { rewards } = useStudentRewards({ userId: user?.id ?? '', heatmap: heatmapData, assignment });

  if (isLoading) {
    return <CatLoader label="Memuat dasbor..." fullScreen />;
  }

  const handleCheckInSuccess = () => {
    setRefreshKey(prev => prev + 1);
    toast.success('Check-in absensi berhasil!');
  };

  const handleCheckOutSuccess = () => {
    setRefreshKey(prev => prev + 1);
    toast.success('Check-out absensi berhasil!');
  };

  const handleLoadMoreJournals = async () => {
    if (!student || !hasMoreEntries || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const nextOffset = pageOffset + 15;
      const moreEntries = await getJournalEntriesForStudent(student.id, 15, nextOffset);
      if (moreEntries.length < 15) {
        setHasMoreEntries(false);
      }
      setEntries(prev => {
        const existingIds = new Set(prev.map(e => e.id));
        const newEntries = moreEntries.filter(e => !existingIds.has(e.id));
        return [...prev, ...newEntries];
      });
      setPageOffset(nextOffset);
    } catch (err) {
      toast.error('Gagal memuat lebih banyak jurnal.');
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Susun ringkasan progres dari data yang sudah dimuat (logika hitung = getTeacherMonitoringSummary)
  const buildStudentSummary = (): StudentProgressSummary | null => {
    if (!student || !assignment) return null;

    let completed = 0;
    let missing = 0;
    let leave = 0;
    let sick = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    heatmapData.forEach(day => {
      // Hanya hitung status untuk tanggal hingga HARI INI
      const dayDate = new Date(day.date);
      if (dayDate > today) return;

      if (day.status === 'GREEN') {
        completed++;
      } else if (day.status === 'RED') {
        missing++;
      } else if (day.status === 'YELLOW') {
        leave++;
      } else if (day.status === 'BLUE') {
        sick++;
      } else if (day.status === 'GRAY') {
        // Weekend opsional terisi dihitung completed
        if (day.entry && day.entry.status === 'present') completed++;
      }
    });

    const countedDays = completed + missing + leave + sick;
    const rate = countedDays > 0 ? Math.round((completed / countedDays) * 100) : 0;

    return {
      id: student.id,
      fullName: student.fullName || user?.fullName || 'Siswa',
      nis: student.nis || user?.nis || '---',
      class: student.class || user?.class || '---',
      companyName: assignment.companyName,
      startDate: assignment.startDate,
      endDate: assignment.endDate,
      totalDays: heatmapData.length,
      completedDays: completed,
      missingDays: missing,
      leaveDays: leave,
      sickDays: sick,
      completionRate: rate,
      teacherName: supervisors.length > 0
        ? supervisors.map(s => s.fullName).join(', ')
        : assignment.teacherName,
      heatmap: heatmapData
    };
  };

  const handleExportPdf = async () => {
    const summary = buildStudentSummary();
    if (!summary) {
      toast.error('Data siswa atau periode PKL belum tersedia.');
      return;
    }
    setIsExportingPdf(true);
    try {
      await exportStudentToPDF(summary, {
        simpleTitle: true,
        includeSignature: false,
        entriesLimit: 500
      });
      toast.success(`Berhasil mencetak PDF jurnal ${summary.fullName}!`);
    } catch (err) {
      toast.error('Gagal mengekspor data ke PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <motion.div
      className="space-y-6"
      initial="hidden"
      animate="visible"
      variants={staggerContainer(0.12)}
    >
      {/* Welcome & Info Card */}
      <motion.div
        variants={fadeUp}
        className="relative overflow-hidden rounded-3xl p-6 md:p-8 text-white shadow-lg bg-gradient-to-br from-teal-800 via-teal-700 to-teal-900 dark:from-teal-950 dark:via-[#0B2826] dark:to-[#06201E] border border-teal-600/20 dark:border-teal-400/10"
      >
        {/* dot pattern dekoratif + watermark FA */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.3) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
          aria-hidden="true"
        />
        <div className="absolute -right-6 -bottom-8 opacity-10" aria-hidden="true">
          <FaIcon icon={faBuilding} className="!h-44 !w-44" />
        </div>
        <div className="space-y-4 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 bg-white/15 text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ring-1 ring-white/20 backdrop-blur-sm">
                <FaIcon icon={faGraduationCap} size="xs" className="text-teal-100" />
                Siswa Magang &bull; Absensi
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mt-2">
                Selamat datang, {user?.fullName}!
              </h2>
              <p className="text-white/80 text-xs mt-1">
                NIS: {user?.nis || '---'} | Kelas: {user?.class || '---'} | Jurusan: {student?.departmentName || '---'}
              </p>
            </div>
            
            {/* ABSENSI ACTION BUTTONS (DARI ABSENSI SEBELUMNYA) */}
            <div className="flex gap-2 flex-shrink-0 w-full md:w-auto">
              <MotionButton
                onClick={() => setCheckInOpen(true)}
                disabled={!!todayAttendance?.checkInTime}
                whileTap={tapScale}
                className="bg-green-500 hover:bg-green-600 text-white font-semibold cursor-pointer text-xs h-9 flex-1 md:flex-none"
              >
                <LogIn className="h-4 w-4 mr-1.5" />
                Check In Face ID
              </MotionButton>
              <MotionButton
                onClick={() => setCheckOutOpen(true)}
                disabled={!todayAttendance?.checkInTime || !!todayAttendance?.checkOutTime}
                whileTap={tapScale}
                className="bg-sky-500 hover:bg-sky-600 text-white font-semibold cursor-pointer text-xs h-9 flex-1 md:flex-none"
              >
                <LogOut className="h-4 w-4 mr-1.5" />
                Check Out Face ID
              </MotionButton>
            </div>
          </div>
          
          {assignment && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-white/20 text-sm">
              <div className="flex items-center gap-2.5">
                <div className="bg-white/10 ring-1 ring-white/15 p-2 rounded-lg">
                  <FaIcon icon={faBuilding} size="sm" className="text-teal-100" />
                </div>
                <div>
                  <p className="text-white/60 text-xs">Perusahaan PKL</p>
                  <p className="font-semibold text-xs">{assignment.companyName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="bg-white/10 ring-1 ring-white/15 p-2 rounded-lg">
                  <User className="h-4 w-4 text-teal-100" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-white/60 text-xs">Guru Pembimbing</p>
                  <p className="font-semibold text-xs">
                    {supervisors.length > 0 
                      ? supervisors.map(s => s.fullName).join(', ') 
                      : (assignment?.teacherName || 'Menunggu Penugasan')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="bg-white/10 ring-1 ring-white/15 p-2 rounded-lg">
                  <FaIcon icon={faCalendarDay} size="sm" className="text-teal-100" />
                </div>
                <div>
                  <p className="text-white/60 text-xs">Periode PKL</p>
                  <p className="font-semibold text-xs">
                    {formatDateIndonesian(assignment.startDate)} - {formatDateIndonesian(assignment.endDate)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Strip reward — klik menuju halaman Reward & Lencana */}
          {rewards && (
            <Link href="/student/rewards" className="block">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm transition-colors hover:bg-white/15">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold ring-1 ring-white/20">
                    <FaIcon icon={rewards.tier.icon} size="xs" className="text-amber-300" />
                    {rewards.tier.name}
                  </span>
                  <div className="flex min-w-[140px] flex-1 items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                      <div className="h-full rounded-full bg-amber-300" style={{ width: `${rewards.xpPct}%` }} />
                    </div>
                    <span className="text-[11px] font-bold text-white/90">{rewards.xp}/{rewards.maxXp} XP</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold ring-1 ring-white/20">
                    <FaIcon icon={faFire} size="xs" className="text-amber-300" />
                    {rewards.currentStreak} hari
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold ring-1 ring-white/20">
                    <FaIcon icon={faTrophy} size="xs" className="text-amber-300" />
                    {rewards.tierIndex + 1}/4 lencana
                  </span>
                </div>
                <p className="mt-2 text-[11px] font-semibold text-white/70">
                  {rewards.nextTier && rewards.xpToNextTier !== null
                    ? `Tinggal ${rewards.xpToNextTier} XP lagi ke ${rewards.nextTier.name} — lanjut isi jurnal!`
                    : 'Tier tertinggi tercapai — pertahankan konsistensimu!'}
                </p>
              </div>
            </Link>
          )}
        </div>
      </motion.div>

      {/* JIKA PERIODE PKL BELUM TERDAFTAR */}
      {!assignment && (
        <MotionCard
          variants={fadeUp}
          className="border-dashed border-2 border-border"
        >
          <CardContent className="flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="bg-yellow-100 dark:bg-yellow-950 p-3 rounded-full text-yellow-600 dark:text-yellow-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <CardTitle className="text-sm">Periode PKL Belum Terdaftar</CardTitle>
            <CardDescription className="max-w-sm text-xs">
              Akun Anda belum memiliki data penugasan periode PKL yang aktif di sekolah. Silakan hubungi Guru Pembimbing Anda untuk mendaftarkan instansi PKL.
            </CardDescription>
          </CardContent>
        </MotionCard>
      )}

      {assignment && (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          variants={staggerContainer(0.12)}
        >
          {/* Journal Submission Status */}
          <MotionCard
            variants={fadeUp}
            whileHover={{ y: -3 }}
            className="md:col-span-1 border border-border shadow-sm rounded-2xl bg-card"
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground">Status Jurnal Hari Ini</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">{formatDateIndonesian(todayStr)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-4 text-center space-y-4">
              {todayEntry ? (
                <>
                  <div className={cn(
                    "p-3 rounded-2xl border",
                    getStatus(todayEntry.status).cardTint
                  )}>
                    {todayEntry.status === 'present' && <CheckCircle2 className="h-8 w-8" />}
                    {todayEntry.status === 'leave' && <Clock className="h-8 w-8" />}
                    {todayEntry.status === 'sick' && <HeartPulse className="h-8 w-8" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-foreground">Jurnal Sudah Diisi</h3>
                    <Badge variant="outline" className={cn(
                      "mt-1.5 capitalize text-[10px] font-bold px-2.5 py-0.5 rounded-full border",
                      getStatus(todayEntry.status).badge
                    )}>
                      {getStatus(todayEntry.status).label}
                    </Badge>
                  </div>
                  <Link href={`/student/journal/${todayEntry.id}`} className="w-full">
                    <Button variant="outline" className="w-full cursor-pointer text-xs h-9 rounded-xl">
                      Lihat Jurnal Saya
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-2xl text-rose-600 dark:text-rose-300">
                    <XCircle className="h-8 w-8" />
                  </div>
                  {todayAttendance ? (
                    <>
                      <div>
                        <h3 className="font-bold text-sm text-foreground">Jurnal Belum Diisi</h3>
                        <p className="text-[11px] text-muted-foreground mt-1">Segera kirimkan laporan jurnal harian Anda.</p>
                      </div>
                      <Link href="/student/journal/new" className="w-full">
                        <Button className="w-full cursor-pointer text-xs h-9 rounded-xl font-bold">
                          <FileText className="h-3.5 w-3.5 mr-1.5" />
                          Isi Jurnal Sekarang
                        </Button>
                      </Link>
                    </>
                  ) : (
                    <>
                      <div>
                        <h3 className="font-bold text-sm text-foreground">Jurnal Belum Diisi</h3>
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 font-semibold">Silakan lakukan absen/check-in hari ini terlebih dahulu.</p>
                      </div>
                      <Button disabled className="w-full text-xs h-9 rounded-xl cursor-not-allowed">
                        <FileText className="h-3.5 w-3.5 mr-1.5" />
                        Isi Jurnal (Belum Absen)
                      </Button>
                    </>
                  )}
                </>
              )}
            </CardContent>
          </MotionCard>

          {/* PKL Progress Card */}
          <MotionCard
            variants={fadeUp}
            whileHover={{ y: -3 }}
            className="md:col-span-2 border border-border shadow-sm rounded-2xl bg-card flex flex-col justify-between"
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground">Progres Jurnal PKL</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">Persentase pengisian jurnal keaktifan PKL Anda</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 flex-1 flex flex-col justify-center">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Progres Jurnal</span>
                  <span className="font-extrabold text-primary">{progressStats.percent}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted border border-border">
                  <motion.div
                    className="h-full rounded-full bg-primary"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressStats.percent}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut', delay: 0.35 }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-muted/40 p-3 rounded-xl border border-border">
                  <p className="text-muted-foreground font-medium">Jurnal Disubmit</p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-300 mt-0.5">{progressStats.completed}</p>
                </div>

                <div className="bg-muted/40 p-3 rounded-xl border border-border">
                  <p className="text-muted-foreground font-medium">Sisa Hari</p>
                  <p className="text-xl font-extrabold text-primary mt-0.5">{progressStats.remaining}</p>
                </div>

                <div className="bg-muted/40 p-3 rounded-xl border border-border">
                  <p className="text-muted-foreground font-medium">Total Hari</p>
                  <p className="text-xl font-extrabold text-foreground mt-0.5">
                    {progressStats.total} <span className="text-[10px] font-normal text-muted-foreground">Hari</span>
                  </p>
                </div>
              </div>
            </CardContent>
          </MotionCard>
        </motion.div>
      )}

      {/* COMBINED TABS (NEW HEATMAP + OLD ATTENDANCE HISTORY) */}
      <motion.div variants={fadeUp}>
      <Tabs defaultValue="monitoring" className="w-full">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 max-w-lg gap-1">
          <TabsTrigger value="monitoring" className="text-xs">Jurnal & Heatmap</TabsTrigger>
          <TabsTrigger value="overview" className="text-xs">Absen Hari Ini</TabsTrigger>
          <TabsTrigger value="history" className="text-xs">Riwayat Absen</TabsTrigger>
          <TabsTrigger value="timeline" className="text-xs">Aktivitas Jurnal</TabsTrigger>
        </TabsList>

        {/* Tab 1: Heatmap Monitoring */}
        <TabsContent value="monitoring" className="mt-4 animate-in fade-in duration-350">
          {assignment && (
            <Card className="border border-border shadow-sm rounded-2xl bg-card">
              <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-sm font-bold text-foreground">Heatmap Log Jurnal Harian</CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">Grid kontribusi harian pengisian jurnal PKL Anda</CardDescription>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                  <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 bg-emerald-500 rounded-sm"></div><span>Hadir</span></div>
                  <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 bg-rose-500 rounded-sm"></div><span>Alpa</span></div>
                  <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 bg-amber-400 rounded-sm"></div><span>Izin</span></div>
                  <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 bg-sky-500 rounded-sm"></div><span>Sakit</span></div>
                  <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 bg-muted rounded-sm border border-border"></div><span>Libur</span></div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="border border-border p-4 rounded-xl bg-muted/30 w-full">
                  {heatmapColumns.length > 0 ? (
                    <div className="flex gap-1 overflow-x-auto pb-4 pt-2">
                      {heatmapColumns.map((week, weekIdx) => (
                        <div key={weekIdx} className="flex flex-col gap-1 flex-shrink-0">
                          {week.map((day, dayIdx) => {
                            if (!day) {
                              return <div key={dayIdx} className="w-3.5 h-3.5 bg-transparent" />;
                            }
                            return (
                              <TooltipProvider key={day.date}>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div
                                      className={cn(
                                        "w-3.5 h-3.5 rounded ring-1 ring-black/5 dark:ring-white/10 transition-all duration-200 hover:scale-125 cursor-pointer",
                                        day.status === 'GREEN' && 'bg-emerald-500 hover:bg-emerald-600',
                                        day.status === 'RED' && 'bg-rose-500 hover:bg-rose-600',
                                        day.status === 'YELLOW' && 'bg-amber-400 hover:bg-amber-500',
                                        day.status === 'BLUE' && 'bg-sky-500 hover:bg-sky-600',
                                        day.status === 'GRAY' && 'bg-muted hover:bg-muted-foreground/20',
                                        day.status === 'DARK_GRAY' && 'bg-transparent border border-dashed border-border'
                                      )}
                                    />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <div className="text-xs space-y-0.5">
                                      <p className="font-semibold">{formatDateIndonesian(day.date)}</p>
                                      <p className="capitalize">
                                        Status: <span className="font-semibold">
                                          {day.status === 'GREEN' && 'Hadir (Jurnal Terisi)'}
                                          {day.status === 'RED' && 'Alpa (Belum Isi)'}
                                          {day.status === 'YELLOW' && 'Izin'}
                                          {day.status === 'BLUE' && 'Sakit'}
                                          {day.status === 'GRAY' && (day.event ? `Libur: ${day.event.title}` : day.isOptionalWeekend ? 'Akhir Pekan (Opsional)' : 'Libur')}
                                          {day.status === 'DARK_GRAY' && 'Di Luar Periode PKL'}
                                        </span>
                                      </p>
                                      {day.entry?.notes && <p className="text-muted-foreground italic max-w-xs truncate">Alasan: {day.entry.notes}</p>}
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-muted-foreground text-xs">Tidak ada data untuk rentang PKL ini.</div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 2: Absensi Hari Ini (DARI ABSENSI SEBELUMNYA) */}
        <TabsContent value="overview" className="mt-4 animate-in fade-in duration-350">
          <AttendanceTable key={`overview-${refreshKey}`} />
        </TabsContent>

        {/* Tab 3: Riwayat Absen (DARI ABSENSI SEBELUMNYA) */}
        <TabsContent value="history" className="mt-4 animate-in fade-in duration-350">
          <AttendanceHistory key={`history-${refreshKey}`} />
        </TabsContent>

        {/* Tab 4: Timeline & Jurnal Riwayat */}
        <TabsContent value="timeline" className="mt-4 animate-in fade-in duration-350">
          <Card className="border border-border shadow-sm rounded-2xl bg-card">
            <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-sm font-bold text-foreground">Aktivitas Jurnal Terkini</CardTitle>
                <CardDescription className="text-xs text-muted-foreground">Menampilkan riwayat entri jurnal aktivitas PKL Anda</CardDescription>
              </div>
              <MotionButton
                onClick={handleExportPdf}
                disabled={!assignment || isExportingPdf}
                whileTap={tapScale}
                className="cursor-pointer text-xs h-9 rounded-xl font-semibold flex-shrink-0"
              >
                <Printer className="h-4 w-4 mr-1.5" />
                {isExportingPdf ? 'Menyiapkan...' : 'Cetak PDF'}
              </MotionButton>
            </CardHeader>
            <CardContent>
              {entries.length > 0 ? (
                <div className="relative pl-6 border-l-2 border-border space-y-6">
                  {entries.map((entry, idx) => {
                    let titleText = 'Jurnal Dikirim';
                    let descText = 'Mengisi jurnal harian aktivitas PKL.';

                    if (entry.status === 'leave') {
                      titleText = 'Izin PKL';
                      descText = entry.notes || 'Pengajuan izin PKL untuk hari ini.';
                    } else if (entry.status === 'sick') {
                      titleText = 'Sakit (Tidak Masuk)';
                      descText = entry.notes || 'Pengajuan keterangan sakit.';
                    } else {
                      titleText = 'Mengisi Jurnal';
                      descText = 'Siswa melaporkan aktivitas harian PKL.';
                    }

                    return (
                      <motion.div
                        key={entry.id}
                        className="relative group"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: 'easeOut', delay: Math.min(idx * 0.05, 0.5) }}
                      >
                        <div className={cn(
                          "absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-4 border-card transition-transform duration-300",
                          getStatus(entry.status).dot,
                          "group-hover:scale-125"
                        )}></div>
                        
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-foreground text-xs">
                              {titleText}
                            </h4>
                            <p className="text-[11px] text-muted-foreground mt-0.5">{formatDateIndonesian(entry.entryDate)}</p>
                            <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
                              {descText}
                            </p>
                          </div>
                          
                          <Link href={`/student/journal/${entry.id}`}>
                            <Button variant="ghost" size="sm" className="text-primary hover:text-primary/80 text-[11px] px-2 cursor-pointer h-7 font-semibold">
                              Detail Jurnal <ArrowRight className="h-3 w-3 ml-1" />
                            </Button>
                          </Link>
                        </div>
                      </motion.div>
                    );
                  })}
                  
                  {hasMoreEntries && (
                    <div className="pt-4 pb-2 flex justify-center">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={handleLoadMoreJournals}
                        disabled={isLoadingMore}
                        className="text-xs px-6 cursor-pointer"
                      >
                        {isLoadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-xs flex flex-col items-center justify-center space-y-2">
                  <FileText className="h-8 w-8 text-muted-foreground/70" />
                  <p>Belum ada jurnal yang pernah dikirim.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </motion.div>

      {/* ABSENSI MODALS (DARI ABSENSI SEBELUMNYA) */}
      <CheckInModal
        isOpen={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSuccess={handleCheckInSuccess}
      />

      <CheckOutModal
        isOpen={checkOutOpen}
        onClose={() => setCheckOutOpen(false)}
        onSuccess={handleCheckOutSuccess}
        checkInTime={todayAttendance?.checkInTime}
      />

      {/* Apresiasi sistem: deteksi naik tier & rekor streak */}
      <TierCelebration rewards={rewards} userId={user?.id ?? ''} />
    </motion.div>
  );
}
