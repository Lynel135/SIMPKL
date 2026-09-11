'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { 
  getStudentByUserId, 
  getStudentPKLAssignment, 
  getActiveTemplateForStudent, 
  getCalendarEvents, 
  submitJournalEntry, 
  getJournalEntriesForStudent 
} from '@/lib/api-monitoring';
import { getAttendanceByStudentAndDate } from '@/lib/api';

import { getCurrentDateString, formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  FileText, ArrowLeft, Upload, CheckCircle2, 
  AlertTriangle, HelpCircle, ShieldAlert, Clock, HeartPulse
} from 'lucide-react';
import Link from 'next/link';
import { Student, PKLAssignment, JournalTemplate, JournalEntry, CalendarEvent } from '@/lib/types-monitoring';

export default function NewJournalPage() {
  const { user } = useAuth();
  const router = useRouter();
  
  const [student, setStudent] = useState<Student | null>(null);
  const [assignment, setAssignment] = useState<PKLAssignment | null>(null);
  const [template, setTemplate] = useState<JournalTemplate | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [existingEntries, setExistingEntries] = useState<JournalEntry[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [answers, setAnswers] = useState<Record<string, string>>({}); // Jawaban untuk field template
  const [uploadingFieldId, setUploadingFieldId] = useState<string | null>(null);

  const attendanceStatus = todayAttendance?.status;

  // Deteksi reload manual untuk menghapus draft di sessionStorage
  useEffect(() => {
    try {
      const navEntries = performance.getEntriesByType('navigation');
      if (navEntries.length > 0) {
        const navType = (navEntries[0] as PerformanceNavigationTiming).type;
        if (navType === 'reload') {
          sessionStorage.removeItem('journal_draft_answers');
        }
      }
    } catch (e) {
      console.warn('Performance navigation check not supported:', e);
    }
  }, []);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        const studentProfile = await getStudentByUserId(user.id);
        if (studentProfile) {
          setStudent(studentProfile);
          
          const [pklAssign, activeTemplate, events, journals, att] = await Promise.all([
            getStudentPKLAssignment(studentProfile.id),
            getActiveTemplateForStudent(studentProfile.id),
            getCalendarEvents(),
            getJournalEntriesForStudent(studentProfile.id),
            getAttendanceByStudentAndDate(user.id, getCurrentDateString())
          ]);

          setAssignment(pklAssign);
          setTemplate(activeTemplate);
          setCalendarEvents(events);
          setExistingEntries(journals);
          setTodayAttendance(att);

          // Inisialisasi default answers untuk checkboxes (array kosong diserialisasi)
          if (activeTemplate?.fields) {
            const initial: Record<string, string> = {};
            activeTemplate.fields.forEach(f => {
              if (f.fieldType === 'Checkbox') {
                initial[f.id] = JSON.stringify([]);
              } else {
                initial[f.id] = '';
              }
            });

            // Pulihkan draft jika ada di sessionStorage
            const savedAnswers = sessionStorage.getItem('journal_draft_answers');
            if (savedAnswers) {
              try {
                const parsed = JSON.parse(savedAnswers);
                Object.assign(initial, parsed);
              } catch (e) {
                console.error('Failed to parse saved journal draft answers:', e);
              }
            }

            setAnswers(initial);
          }
        }
      } catch (error) {
        console.error('Error loading journal dynamic form:', error);
        toast.error('Gagal memuat template jurnal.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  // Sinkronisasikan answers ke sessionStorage setiap kali ada perubahan input
  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      sessionStorage.setItem('journal_draft_answers', JSON.stringify(answers));
    }
  }, [answers]);

  const todayStr = getCurrentDateString();

  // VALIDASI HARI PKL & LIBUR
  // Hari libur global dan akhir pekan bersifat OPSIONAL (fleksibel):
  // siswa tetap boleh presensi masuk/pulang dan mengisi jurnal.
  const validation: {
    valid: boolean;
    reason: string;
    isWeekend?: boolean;
    isHoliday?: boolean;
    alreadySubmitted?: boolean;
  } = React.useMemo(() => {
    if (isLoading) return { valid: true, reason: '' };
    if (!student || !assignment) return { valid: false, reason: 'Anda belum memiliki periode PKL yang aktif.' };

    const todayDate = new Date(todayStr + 'T00:00:00');
    const startDate = new Date(assignment.startDate + 'T00:00:00');
    const endDate = new Date(assignment.endDate + 'T00:00:00');

    // 1. Di luar periode PKL
    if (todayDate < startDate || todayDate > endDate) {
      return {
        valid: false,
        reason: `Hari ini berada di luar periode PKL Anda (${formatDateIndonesian(assignment.startDate)} s/d ${formatDateIndonesian(assignment.endDate)}).`
      };
    }

    // 2. PKL Suspended
    if (assignment.status === 'Suspended') {
      return { valid: false, reason: 'Periode PKL Anda sedang ditangguhkan (Suspended).' };
    }

    // 3. Hari libur global (kalender) — dicatat dulu, diperlakukan opsional di langkah 6
    const holiday = calendarEvents.find(e => e.date === todayStr);

    // 4. Sudah isi hari ini
    const alreadySubmitted = existingEntries.some(e => e.entryDate === todayStr);
    if (alreadySubmitted) {
      return { valid: false, reason: 'Anda sudah mengisi jurnal untuk hari ini.', alreadySubmitted: true };
    }

    // 5. Belum absen / check-in hari ini
    if (!todayAttendance) {
      return {
        valid: false,
        reason: 'Anda belum melakukan absen masuk (check-in) atau melaporkan ketidakhadiran hari ini. Silakan lakukan absen terlebih dahulu di halaman utama sebelum mengisi jurnal.'
      };
    }

    // Pengecekan status kehadiran harus berstatus hadir (on_time, late, no_checkout)
    const allowedStatuses = ['on_time', 'late', 'no_checkout'];
    if (!allowedStatuses.includes(todayAttendance.status)) {
      let statusText = todayAttendance.status;
      if (todayAttendance.status === 'absent') statusText = 'Alpa (Absent)';
      if (todayAttendance.status === 'izin' || todayAttendance.status === 'pending_izin') statusText = 'Izin (Leave)';
      if (todayAttendance.status === 'sakit' || todayAttendance.status === 'pending_sakit') statusText = 'Sakit (Sick)';

      return {
        valid: false,
        reason: `Pengisian jurnal ditutup karena status absensi Anda hari ini adalah "${statusText}". Anda hanya dapat mengisi jurnal jika hadir.`
      };
    }

    // 6. Hari libur global -> Opsional (sama seperti akhir pekan)
    if (holiday) {
      return {
        valid: true,
        isHoliday: true,
        reason: `Hari ini adalah hari libur: ${holiday.title}. Presensi dan pengisian jurnal bersifat opsional.`
      };
    }

    // 7. Akhir pekan (Sabtu & Minggu) -> Opsional
    const dayOfWeek = todayDate.getDay(); // 0 = Sunday, 6 = Saturday
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      return {
        valid: true,
        isWeekend: true,
        reason: 'Hari ini adalah akhir pekan. Pengisian jurnal bersifat opsional untuk instansi yang mewajibkan.'
      };
    }

    return { valid: true, reason: '' };
  }, [isLoading, student, assignment, todayStr, calendarEvents, existingEntries, todayAttendance]);

  // Handle input perubahan jawaban
  const handleInputChange = (fieldId: string, value: string) => {
    setAnswers(prev => ({
      ...prev,
      [fieldId]: value
    }));
  };

  // Handle checkbox perubahan jawaban
  const handleCheckboxChange = (fieldId: string, optionValue: string, checked: boolean) => {
    const currentVal = answers[fieldId] ? JSON.parse(answers[fieldId]) : [];
    let newVal: string[];
    if (checked) {
      newVal = [...currentVal, optionValue];
    } else {
      newVal = currentVal.filter((v: string) => v !== optionValue);
    }
    setAnswers(prev => ({
      ...prev,
      [fieldId]: JSON.stringify(newVal)
    }));
  };

  // Handle file upload
  const handleFileUpload = async (fieldId: string, file: File) => {
    setUploadingFieldId(fieldId);
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        handleInputChange(fieldId, base64Data);
        toast.success('File berhasil dimuat!');
        setUploadingFieldId(null);
      };
      reader.onerror = () => {
        toast.error('Gagal membaca berkas.');
        setUploadingFieldId(null);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error(error);
      toast.error('Gagal membaca berkas.');
      setUploadingFieldId(null);
    }
  };

  // Submit Jurnal
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !template) return;

    setIsSubmitting(true);
    try {
      // Validasi field required
      for (const field of template.fields || []) {
        const val = answers[field.id];
        if (field.required) {
          if (field.fieldType === 'Checkbox') {
            if (!val || val === '[]') {
              toast.error(`Field "${field.label}" wajib diisi (centang minimal salah satu).`);
              setIsSubmitting(false);
              return;
            }
          } else {
            if (!val || val.trim() === '') {
              toast.error(`Field "${field.label}" wajib diisi.`);
              setIsSubmitting(false);
              return;
            }
          }
        }
      }

      const formattedAnswers = Object.entries(answers).map(([fieldId, value]) => ({
        fieldId,
        value
      }));

      await submitJournalEntry(
        student.id,
        template.id,
        todayStr,
        'present',
        null,
        formattedAnswers
      );

      toast.success('Jurnal harian berhasil dikirim!');
      sessionStorage.removeItem('journal_draft_answers');
      router.push('/student');
    } catch (error: any) {
      console.error('Error submitting journal entry:', error);
      let errMsg = error.message || 'Gagal mengirim jurnal harian.';
      if (errMsg.toLowerCase().includes('enforce_journal_entry_date') || errMsg.toLowerCase().includes('check_journal_entry_date')) {
        errMsg = 'Pengisian jurnal ditolak: Anda hanya diperbolehkan mengisi jurnal untuk hari ini (WIB).';
      }
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Loading Screen
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Menyiapkan form jurnal...</span>
      </div>
    );
  }

  // Jika tidak valid mengisi
  if (!validation.valid) {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-6">
        <Link href="/student">
          <Button variant="ghost" className="cursor-pointer">
            <ArrowLeft className="h-4 w-4 mr-2" /> Kembali ke Dasbor
          </Button>
        </Link>
        <Card className="border-rose-200 dark:border-rose-950 bg-rose-50/50 dark:bg-rose-950/10">
          <CardHeader className="flex flex-col items-center text-center pb-4">
            <div className="bg-rose-100 dark:bg-rose-900/50 p-3 rounded-full text-rose-600 dark:text-rose-400 mb-2">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <CardTitle className="text-xl text-rose-700 dark:text-rose-400">Pengisian Jurnal Ditutup</CardTitle>
          </CardHeader>
          <CardContent className="text-center text-sm text-gray-650 dark:text-gray-400 pb-6 space-y-4">
            <p>{validation.reason}</p>
            {validation.alreadySubmitted && (
              <div className="pt-2">
                <Link href="/student">
                  <Button className="bg-blue-600 hover:bg-blue-700 cursor-pointer">Lihat Riwayat Jurnal</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Bila Guru belum membuat template sama sekali
  if (!template) {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-6">
        <Link href="/student">
          <Button variant="ghost" className="cursor-pointer">
            <ArrowLeft className="h-4 w-4 mr-2" /> Kembali ke Dasbor
          </Button>
        </Link>
        <Card className="border-yellow-250 dark:border-yellow-950 bg-yellow-50/20">
          <CardContent className="flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="bg-yellow-100 p-3 rounded-full text-yellow-600">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <CardTitle>Template Jurnal Belum Aktif</CardTitle>
            <p className="text-sm text-gray-500 max-w-sm">
              Guru Pembimbing Anda belum mengaktifkan template jurnal untuk siswa bimbingannya.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link href="/student">
          <Button variant="ghost" className="cursor-pointer">
            <ArrowLeft className="h-4 w-4 mr-2" /> Dasbor
          </Button>
        </Link>
        <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200">
          Jurnal Hari Ini
        </Badge>
      </div>

      {/* Banner info: akhir pekan / hari libur bersifat opsional */}
      {(validation.isWeekend || validation.isHoliday) && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 rounded-xl text-sm">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <span>{validation.reason}</span>
        </div>
      )}

      {/* Main Card Form */}
      <Card className="border border-gray-200 dark:border-gray-800 shadow-lg">
        <CardHeader className="bg-gray-50/50 dark:bg-gray-950/20 border-b border-gray-200 dark:border-gray-800">
          <CardTitle className="text-xl flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            Isi Jurnal Aktivitas Harian
          </CardTitle>
          <CardDescription>
            Kirimkan jurnal kegiatan PKL Anda untuk tanggal <span className="font-semibold">{formatDateIndonesian(todayStr)}</span>.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* DYNAMIC FIELDS DARI TEMPLATE */}
            {template && (
              <div className="space-y-6">
                {template.fields?.map((field) => (
                  <div key={field.id} className="space-y-2">
                    <Label className="text-sm font-semibold flex items-center gap-1">
                      {field.label}
                      {field.required && <span className="text-rose-500">*</span>}
                    </Label>
                    
                    {/* Render Text */}
                    {field.fieldType === 'Text' && (
                      <Input
                        type="text"
                        placeholder={`Masukkan ${field.label.toLowerCase()}...`}
                        value={answers[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        required={field.required}
                      />
                    )}

                    {/* Render Textarea */}
                    {field.fieldType === 'Textarea' && (
                      <Textarea
                        placeholder={`Tuliskan ${field.label.toLowerCase()}...`}
                        rows={4}
                        value={answers[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        required={field.required}
                      />
                    )}

                    {/* Render Number */}
                    {field.fieldType === 'Number' && (
                      <Input
                        type="number"
                        placeholder="Masukkan angka..."
                        value={answers[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        required={field.required}
                      />
                    )}

                    {/* Render Date */}
                    {field.fieldType === 'Date' && (
                      <Input
                        type="date"
                        value={answers[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        required={field.required}
                      />
                    )}

                    {/* Render Select */}
                    {field.fieldType === 'Select' && (
                      <Select
                        value={answers[field.id] || ''}
                        onValueChange={(val) => handleInputChange(field.id, val)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={`Pilih ${field.label.toLowerCase()}`} />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options?.map((opt) => (
                            <SelectItem key={opt} value={opt}>
                              {opt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    {/* Render Radio */}
                    {field.fieldType === 'Radio' && (
                      <RadioGroup
                        value={answers[field.id] || ''}
                        onValueChange={(val) => handleInputChange(field.id, val)}
                        className="flex flex-col gap-2 pt-1.5"
                      >
                        {field.options?.map((opt) => (
                          <div key={opt} className="flex items-center space-x-2">
                            <RadioGroupItem value={opt} id={`${field.id}-${opt}`} />
                            <Label htmlFor={`${field.id}-${opt}`} className="font-normal cursor-pointer">
                              {opt}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    )}

                    {/* Render Checkbox */}
                    {field.fieldType === 'Checkbox' && (
                      <div className="flex flex-col gap-2 pt-1.5">
                        {field.options?.map((opt) => {
                          const currentVals = answers[field.id] ? JSON.parse(answers[field.id]) : [];
                          const isChecked = currentVals.includes(opt);
                          return (
                            <div key={opt} className="flex items-center space-x-2">
                              <Checkbox
                                id={`${field.id}-${opt}`}
                                checked={isChecked}
                                onCheckedChange={(checked) => handleCheckboxChange(field.id, opt, !!checked)}
                              />
                              <Label htmlFor={`${field.id}-${opt}`} className="font-normal cursor-pointer select-none">
                                {opt}
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Render File Upload */}
                    {field.fieldType === 'File Upload' && (
                      <div className="border border-gray-200 dark:border-gray-800 rounded-xl p-4 space-y-3 bg-gray-50/30 dark:bg-gray-950/10">
                        {answers[field.id] ? (
                          <div className="flex items-center justify-between gap-3 text-xs bg-emerald-50 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900">
                            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" />
                              <a href={answers[field.id]} target="_blank" rel="noopener noreferrer" className="underline font-semibold block truncate max-w-xs">
                                Berkas Terupload
                              </a>
                            </div>
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => handleInputChange(field.id, '')}
                              className="text-rose-600 hover:text-rose-700 h-7 text-xs px-2 cursor-pointer"
                            >
                              Hapus
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <input
                              type="file"
                              id={`file-input-${field.id}`}
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleFileUpload(field.id, file);
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="cursor-pointer"
                              disabled={uploadingFieldId === field.id}
                              onClick={() => document.getElementById(`file-input-${field.id}`)?.click()}
                            >
                              {uploadingFieldId === field.id ? (
                                <>
                                  <Spinner className="mr-2 h-4 w-4 animate-spin" />
                                  Mengunggah...
                                </>
                              ) : (
                                <>
                                  <Upload className="h-4 w-4 mr-2" />
                                  Pilih Dokumen/Gambar
                                </>
                              )}
                            </Button>
                            <span className="text-xs text-gray-500">Maks. 5MB</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-800 flex gap-3">
              <Link href="/student" className="flex-1">
                <Button type="button" variant="outline" className="w-full cursor-pointer">
                  Batal
                </Button>
              </Link>
              <Button 
                type="submit" 
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                disabled={isSubmitting || uploadingFieldId !== null}
              >
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  'Kirim Jurnal'
                )}
              </Button>
            </div>

          </form>
        </CardContent>
      </Card>
    </div>
  );
}
