'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  getTeacherByUserId, 
  getTeacherMonitoringSummary,
  getJournalEntriesForStudent
} from '@/lib/api-monitoring';
import { formatDateIndonesian, formatDate } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  Users, Calendar, Building2, FileText, ArrowLeft, 
  FileDown, Printer, History, CheckCircle2, 
  Clock, HeartPulse, ArrowUpRight
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Teacher, StudentProgressSummary, JournalEntry, HeatmapDay } from '@/lib/types-monitoring';
import { exportStudentToExcel, exportStudentToPDF } from '@/lib/export';

export default function StudentMonitoringPage() {
  const { user } = useAuth();
  
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [summaries, setSummaries] = useState<StudentProgressSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentEntries, setStudentEntries] = useState<JournalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEntriesLoading, setIsEntriesLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        const teacherProfile = await getTeacherByUserId(user.id);
        if (teacherProfile) {
          setTeacher(teacherProfile);
          
          const summaryList = await getTeacherMonitoringSummary(teacherProfile.id);
          setSummaries(summaryList);
        }
      } catch (error) {
        console.error('Error loading monitoring summaries:', error);
        toast.error('Gagal memuat daftar siswa bimbingan.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  // Muat entri jurnal rinci ketika guru memilih seorang siswa
  useEffect(() => {
    async function loadStudentEntries() {
      if (!selectedStudentId) {
        setStudentEntries([]);
        return;
      }
      setIsEntriesLoading(true);
      try {
        const list = await getJournalEntriesForStudent(selectedStudentId);
        setStudentEntries(list);
      } catch (error) {
        console.error('Error loading student journal list:', error);
        toast.error('Gagal memuat riwayat jurnal siswa.');
      } finally {
        setIsEntriesLoading(false);
      }
    }
    loadStudentEntries();
  }, [selectedStudentId]);

  // Ambil summary siswa yang sedang terpilih
  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return summaries.find(s => s.id === selectedStudentId) || null;
  }, [summaries, selectedStudentId]);

  // Urutkan heatmap data terpilih secara descending untuk render timeline harian
  const sortedTimeline = useMemo(() => {
    if (!selectedStudent) return [];
    
    const today = new Date();
    today.setHours(0,0,0,0);

    return [...selectedStudent.heatmap]
      .filter(day => new Date(day.date) <= today)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [selectedStudent]);

  // Kelompokkan heatmap menjadi kolom minggu
  const heatmapColumns = useMemo(() => {
    if (!selectedStudent) return [];
    
    const padded: (HeatmapDay | null)[] = [];
    const startDayOfWeek = new Date(selectedStudent.heatmap[0].date).getDay();
    
    for (let i = 0; i < startDayOfWeek; i++) {
      padded.push(null);
    }
    padded.push(...selectedStudent.heatmap);

    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [selectedStudent]);

  // Ekspor Excel
  const handleExportExcel = async (studentSummary: StudentProgressSummary) => {
    setIsExporting(true);
    try {
      await exportStudentToExcel(studentSummary);
      toast.success(`Berhasil mengekspor jurnal ${studentSummary.fullName} ke Excel!`);
    } catch (error) {
      console.error(error);
      toast.error('Gagal mengekspor data ke Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  // Ekspor PDF
  const handleExportPDF = async (studentSummary: StudentProgressSummary) => {
    setIsExporting(true);
    try {
      await exportStudentToPDF(studentSummary);
      toast.success(`Berhasil mencetak PDF jurnal ${studentSummary.fullName}!`);
    } catch (error) {
      console.error(error);
      toast.error('Gagal mengekspor data ke PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return <CatLoader label="Memuat pemantauan siswa..." fullScreen />;
  }

  return (
    <div className="space-y-6">
      {/* Back to selection link */}
      {selectedStudentId && (
        <Button 
          variant="ghost" 
          onClick={() => setSelectedStudentId(null)}
          className="cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Kembali ke Daftar Siswa
        </Button>
      )}

      {/* JIKA SISWA BELUM DIPILIH: TAMPILKAN DAFTAR SISWA */}
      {!selectedStudentId ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          <PageHeader title="Monitoring Siswa PKL" description="Pantau keaktifan jurnal dan kehadiran harian siswa bimbingan Anda" kicker="Evaluasi" icon={<IconTile tone="brand"><Users className="h-5 w-5" /></IconTile>} />

          <Card className="border border-border shadow-md">
            <CardContent className="p-0">
              {summaries.length > 0 ? (
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Siswa</TableHead>
                      <TableHead className="font-semibold text-xs py-3.5">NIS & Kelas</TableHead>
                      <TableHead className="font-semibold text-xs py-3.5">Tempat Magang</TableHead>
                      <TableHead className="font-semibold text-xs py-3.5">Durasi PKL</TableHead>
                      <TableHead className="font-semibold text-xs py-3.5">Keaktifan Jurnal</TableHead>
                      <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summaries.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-bold text-sm py-4 pl-6">{s.fullName}</TableCell>
                        <TableCell className="text-sm py-4">
                          <p className="font-semibold">{s.nis}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{s.class}</p>
                        </TableCell>
                        <TableCell className="text-sm py-4 font-semibold text-foreground/90">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            <span>{s.companyName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm py-4 text-muted-foreground font-medium">
                          {formatDate(s.startDate)} - {formatDate(s.endDate)}
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="space-y-1.5 max-w-[120px]">
                            <div className="flex justify-between text-[10px] font-semibold">
                              <span>{s.completedDays} / {s.totalDays} Hari</span>
                              <span>{s.completionRate}%</span>
                            </div>
                            <Progress value={s.completionRate} className="h-1.5 bg-muted/60 dark:bg-muted" />
                          </div>
                        </TableCell>
                        <TableCell className="py-4 text-right pr-6">
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => setSelectedStudentId(s.id)}
                            className="cursor-pointer text-xs h-8"
                          >
                            Pantau Siswa <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-16 text-muted-foreground text-sm flex flex-col items-center justify-center gap-2">
                  <Users className="h-10 w-10 text-muted-foreground/70" />
                  <p className="font-bold">Belum ada siswa bimbingan yang terdaftar.</p>
                  <p className="text-xs text-muted-foreground font-semibold">Tugaskan siswa pembimbing terlebih dahulu via Super Admin.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* DETAIL MONITORING SISWA */
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          {selectedStudent && (
            <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl border border-primary/25 bg-gradient-to-br from-teal-50 via-teal-100/60 to-teal-50 shadow-md ring-1 ring-black/5 dark:from-[#0B2826] dark:via-[#0E3330] dark:to-[#0B2826] dark:ring-white/10">
              {/* subtle dot pattern for character */}
              <div
                className="pointer-events-none absolute inset-0 opacity-30 dark:opacity-20"
                style={{
                  backgroundImage: 'radial-gradient(rgba(13,148,136,0.25) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
                aria-hidden="true"
              />
              <div className="relative space-y-2">
                <span className="inline-flex bg-primary/10 text-primary border border-primary/25 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                  Detail Monitoring Siswa
                </span>
                <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-foreground">{selectedStudent.fullName}</h2>
                <p className="text-xs text-muted-foreground">
                  NIS: {selectedStudent.nis} | Kelas: {selectedStudent.class} | Instansi: {selectedStudent.companyName}
                </p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  PKL: {formatDateIndonesian(selectedStudent.startDate)} - {formatDateIndonesian(selectedStudent.endDate)}
                </p>
              </div>

              <div className="relative flex items-center gap-2 pt-2 md:pt-0">
                <Button 
                  onClick={() => handleExportExcel(selectedStudent)}
                  disabled={isExporting}
                  variant="outline" 
                  className="bg-card hover:bg-muted text-foreground border-border cursor-pointer text-xs h-9 rounded-xl"
                >
                  <FileDown className="h-4 w-4 mr-1.5" /> Excel
                </Button>
                <Button 
                  onClick={() => handleExportPDF(selectedStudent)}
                  disabled={isExporting}
                  className="cursor-pointer text-xs h-9 rounded-xl font-bold"
                >
                  <Printer className="h-4 w-4 mr-1.5" /> Cetak PDF
                </Button>
              </div>
            </div>
          )}

          {selectedStudent && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="border border-border shadow-sm flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Statistik Kehadiran</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Progres Jurnal</span>
                      <span>{selectedStudent.completionRate}%</span>
                    </div>
                    <Progress value={selectedStudent.completionRate} className="h-2 bg-muted/60 dark:bg-muted" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900">
                      <p className="text-muted-foreground dark:text-muted-foreground">Hadir</p>
                      <p className="text-lg font-bold text-emerald-600 mt-0.5">{selectedStudent.completedDays}</p>
                    </div>

                    <div className="bg-rose-50 dark:bg-rose-950/20 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900">
                      <p className="text-muted-foreground dark:text-muted-foreground">Alpa</p>
                      <p className="text-lg font-bold text-rose-600 mt-0.5">{selectedStudent.missingDays}</p>
                    </div>

                    <div className="bg-amber-50 dark:bg-amber-950/20 p-2.5 rounded-lg border border-amber-100 dark:border-amber-900">
                      <p className="text-muted-foreground dark:text-muted-foreground">Izin</p>
                      <p className="text-lg font-bold text-amber-500 mt-0.5">{selectedStudent.leaveDays}</p>
                    </div>

                    <div className="bg-sky-50 dark:bg-sky-950/20 p-2.5 rounded-lg border border-sky-100 dark:border-sky-900">
                      <p className="text-muted-foreground dark:text-muted-foreground">Sakit</p>
                      <p className="text-lg font-bold text-sky-500 mt-0.5">{selectedStudent.sickDays}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="md:col-span-2 border border-border shadow-sm">
                <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Heatmap Keaktifan Jurnal</CardTitle>
                  <div className="flex items-center gap-1 text-[9px] text-muted-foreground flex-wrap">
                    <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-emerald-500 rounded-sm"></div><span>Hadir</span></div>
                    <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-rose-500 rounded-sm"></div><span>Alpa</span></div>
                    <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-amber-400 rounded-sm"></div><span>Izin</span></div>
                    <div className="flex items-center gap-0.5"><div className="w-2.5 h-2.5 bg-sky-500 rounded-sm"></div><span>Sakit</span></div>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-center h-[120px]">
                  <div className="border border-border p-3 rounded-xl bg-muted/50 dark:bg-background/20 w-full">
                    {heatmapColumns.length > 0 ? (
                      <div className="flex gap-0.5 overflow-x-auto pb-2">
                        {heatmapColumns.map((week, weekIdx) => (
                          <div key={weekIdx} className="flex flex-col gap-0.5 flex-shrink-0">
                            {week.map((day, dayIdx) => {
                              if (!day) {
                                return <div key={dayIdx} className="w-3 h-3 bg-transparent" />;
                              }
                              return (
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
                                          day.status === 'GRAY' && 'bg-muted',
                                          day.status === 'DARK_GRAY' && 'bg-muted/60 dark:bg-card border border-dashed border-border'
                                        )}
                                      />
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <div className="text-xs space-y-0.5">
                                        <p className="font-bold">{formatDateIndonesian(day.date)}</p>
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
                      <div className="text-center text-muted-foreground text-xs py-4">Tidak ada data.</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-1 border border-border shadow-sm flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <History className="h-4.5 w-4.5 text-muted-foreground" />
                  Timeline Log Aktivitas
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto max-h-[450px]">
                {sortedTimeline.length > 0 ? (
                  <div className="relative pl-4 border-l border-border space-y-4 pt-1">
                    {sortedTimeline.map((day) => {
                      let titleText = 'Hari Kerja PKL';
                      let descText = 'Belum ada data jurnal.';

                      if (day.status === 'GREEN') {
                        titleText = 'Present (Hadir)';
                        descText = day.entry?.timelineText || 'Jurnal terisi harian.';
                      } else if (day.status === 'RED') {
                        titleText = 'Alpa (Missing)';
                        descText = 'Tidak mengisi jurnal harian.';
                      } else if (day.status === 'YELLOW') {
                        titleText = 'Izin (Leave)';
                        descText = day.entry?.notes || 'Pengajuan izin PKL.';
                      } else if (day.status === 'BLUE') {
                        titleText = 'Sakit (Sick)';
                        descText = day.entry?.notes || 'Pengajuan izin sakit.';
                      } else if (day.status === 'GRAY') {
                        if (day.event) {
                          titleText = `Hari Libur: ${day.event.title}`;
                          descText = day.event.description || 'Pengecekan pengecualian global.';
                        } else if (day.isOptionalWeekend) {
                          titleText = 'Akhir Pekan';
                          descText = 'Libur opsional akhir pekan.';
                        }
                      }

                      return (
                        <div key={day.date} className="relative group">
                          <div className={cn(
                            "absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border border-card",
                            day.status === 'GREEN' && "bg-emerald-500",
                            day.status === 'RED' && "bg-rose-500 animate-ping",
                            day.status === 'YELLOW' && "bg-amber-400",
                            day.status === 'BLUE' && "bg-sky-500",
                            day.status === 'GRAY' && "bg-muted"
                          )}>
                            {day.status === 'RED' && (
                              <div className="absolute inset-0 bg-rose-500 rounded-full border border-card"></div>
                            )}
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-muted-foreground block">{formatDateIndonesian(day.date)}</span>
                            <span className={cn(
                              "text-[11px] font-bold block mt-0.5",
                              day.status === 'GREEN' && "text-emerald-600 dark:text-emerald-400",
                              day.status === 'RED' && "text-rose-600 dark:text-rose-400",
                              day.status === 'YELLOW' && "text-amber-500",
                              day.status === 'BLUE' && "text-sky-500",
                              day.status === 'GRAY' && "text-muted-foreground"
                            )}>
                              {titleText}
                            </span>
                            <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-0.5 leading-relaxed italic">
                              "{descText}"
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 text-muted-foreground text-xs">Belum ada rentang waktu PKL terlewati.</div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2 border border-border shadow-sm flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <FileText className="h-4.5 w-4.5 text-muted-foreground" />
                  Daftar Jurnal Terkirim
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto max-h-[450px] p-0">
                {isEntriesLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Spinner className="h-6 w-6 text-primary animate-spin" />
                    <span className="ml-2 text-xs text-muted-foreground">Memuat jurnal...</span>
                  </div>
                ) : studentEntries.length > 0 ? (
                  <Table>
                    <TableHeader className="bg-muted/50 dark:bg-muted">
                      <TableRow>
                        <TableHead className="font-semibold text-xs py-3 pl-6">Tanggal</TableHead>
                        <TableHead className="font-semibold text-xs py-3">Status</TableHead>
                        <TableHead className="font-semibold text-xs py-3">Catatan / Jawaban Utama</TableHead>
                        <TableHead className="font-semibold text-xs py-3 text-right pr-6">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {studentEntries.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-semibold text-xs py-3.5 pl-6">
                            {formatDate(entry.entryDate)}
                          </TableCell>
                          <TableCell className="py-3.5">
                            <Badge className={cn(
                              "capitalize text-[9px] font-semibold px-2 py-0.5 rounded-full",
                              entry.status === 'present' && "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-400 border border-green-200 dark:border-green-900",
                              entry.status === 'leave' && "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-amber-400 border border-yellow-250 dark:border-amber-900",
                              entry.status === 'sick' && "bg-primary/10 text-blue-800 dark:bg-primary/15 dark:text-primary border border-primary/25 dark:border-blue-900"
                            )}>
                              {entry.status === 'present' ? 'Hadir' : entry.status === 'leave' ? 'Izin' : 'Sakit'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs py-3.5 font-medium text-muted-foreground max-w-[200px] truncate">
                            {entry.status === 'present' ? 'Jurnal aktivitas harian magang.' : entry.notes || '---'}
                          </TableCell>
                          <TableCell className="py-3.5 text-right pr-6">
                            <Link href={`/student/journal/${entry.id}`}>
                              <Button variant="ghost" size="sm" className="h-7 text-xs text-primary hover:text-primary/80 cursor-pointer">
                                Lihat Jurnal <ArrowUpRight className="h-3 w-3 ml-1" />
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-16 text-muted-foreground text-xs">Siswa belum pernah mengirimkan jurnal harian.</div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
