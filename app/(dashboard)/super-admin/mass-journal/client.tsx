'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Search, Info, BookOpen } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { addMassJournalAction, getLocationTemplatesAction, LocationTemplateInfo } from '@/app/actions/journal-actions';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';

interface MassJournalClientProps {
  locations: any[];
  students: any[];
  assignments: any[];
}

export function MassJournalClient({ locations, students, assignments }: MassJournalClientProps) {
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [status, setStatus] = useState<'present' | 'leave' | 'sick'>('present');
  const [entryType, setEntryType] = useState<'empty' | 'template_default'>('template_default');
  const [defaultText, setDefaultText] = useState<string>('-');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State untuk template sesuai tempat PKL
  const [locationTemplates, setLocationTemplates] = useState<LocationTemplateInfo[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  // Filter students based on selected location
  const availableStudents = useMemo(() => {
    if (!selectedLocation) return [];

    // Filter students where student.location_id matches selectedLocation
    // And ensure they actually have an assignment (so they can receive journals)
    return students.filter(s => {
      if (s.location_id !== selectedLocation) return false;
      const hasAssignment = assignments.some(a => a.student_id === s.id);
      return hasAssignment;
    });
  }, [selectedLocation, students, assignments]);

  const filteredStudents = useMemo(() => {
    if (!searchQuery) return availableStudents;
    const lowerQuery = searchQuery.toLowerCase();
    return availableStudents.filter(
      s => s.full_name?.toLowerCase().includes(lowerQuery) ||
           (s.nis && s.nis.toLowerCase().includes(lowerQuery))
    );
  }, [availableStudents, searchQuery]);

  // Muat template aktif sesuai tempat PKL setiap kali lokasi berganti
  useEffect(() => {
    if (!selectedLocation) {
      setLocationTemplates([]);
      setFieldValues({});
      return;
    }

    let cancelled = false;
    setIsLoadingTemplates(true);

    getLocationTemplatesAction(selectedLocation)
      .then((result) => {
        if (cancelled) return;
        if (!result.success || !result.templates) {
          setLocationTemplates([]);
          toast.error(result.error || 'Gagal memuat template tempat PKL.');
          return;
        }
        setLocationTemplates(result.templates);
        // Prefill setiap field dengan nilai default
        const prefills: Record<string, string> = {};
        result.templates.forEach(t => {
          t.fields.forEach(f => {
            prefills[f.id] = defaultText || '-';
          });
        });
        setFieldValues(prefills);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(err);
          setLocationTemplates([]);
          toast.error('Gagal memuat template tempat PKL.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTemplates(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLocation]);

  const handleSelectAll = () => {
    if (selectedStudentIds.length === filteredStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map(s => s.id));
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleFieldValueChange = (fieldId: string, value: string) => {
    setFieldValues(prev => ({ ...prev, [fieldId]: value }));
  };

  // Menampilkan template hanya bila tipe entry adalah "value template" dan status hadir
  const showTemplatePreview = entryType === 'template_default' && status === 'present';

  const handleSubmit = async () => {
    if (!selectedLocation) {
      toast.error('Pilih tempat PKL terlebih dahulu');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('Pilih rentang tanggal terlebih dahulu');
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      toast.error('Tanggal mulai tidak boleh lebih dari tanggal akhir');
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error('Pilih minimal satu siswa');
      return;
    }
    if (showTemplatePreview) {
      if (locationTemplates.length === 0) {
        toast.error('Belum ada template jurnal aktif untuk tempat PKL ini. Gunakan tipe "Hanya Entry Saja" atau buat template terlebih dahulu.');
        return;
      }
      // Validasi field wajib (required) harus terisi
      const missingLabels: string[] = [];
      locationTemplates.forEach(t => {
        t.fields.forEach(f => {
          if (f.required && f.field_type !== 'File Upload') {
            const v = fieldValues[f.id];
            if (!v || v.trim() === '') {
              missingLabels.push(f.label);
            }
          }
        });
      });
      if (missingLabels.length > 0) {
        toast.error(`Pertanyaan wajib belum terisi: ${missingLabels.join(', ')}`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await addMassJournalAction(
        selectedLocation,
        selectedStudentIds,
        startDate,
        endDate,
        status,
        entryType,
        defaultText,
        showTemplatePreview ? fieldValues : {}
      );

      if (!result.success) {
        throw new Error(result.error);
      }
      toast.success('Berhasil menyimpan jurnal massal');

      // Reset
      setStartDate('');
      setEndDate('');
      setSelectedStudentIds([]);
      setSearchQuery('');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan jurnal massal');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="space-y-2">
              <Label>Pilih Tempat PKL</Label>
              <Select value={selectedLocation} onValueChange={(val) => {
                setSelectedLocation(val);
                setSelectedStudentIds([]);
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih tempat PKL..." />
                </SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedLocation && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <Label>Pilih Siswa ({selectedStudentIds.length} dipilih)</Label>
                  <div className="relative w-64">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Cari siswa..."
                      className="pl-9 h-9"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="border rounded-md">
                  <div className="p-3 border-b bg-muted/40 dark:bg-muted flex items-center gap-3">
                    <Checkbox
                      checked={selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                    <span className="text-sm font-medium">Pilih Semua ({filteredStudents.length} Siswa)</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-2">
                    {filteredStudents.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">Tidak ada siswa ditemukan</p>
                    ) : (
                      filteredStudents.map(student => (
                        <div key={student.id} className="flex items-center gap-3 p-2 hover:bg-muted/60 rounded-md">
                          <Checkbox
                            checked={selectedStudentIds.includes(student.id)}
                            onCheckedChange={() => toggleStudent(student.id)}
                          />
                          <div>
                            <p className="text-sm font-medium">{student.full_name}</p>
                            <p className="text-xs text-muted-foreground">{student.nis} - {student.class}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pratinjau Template Sesuai Tempat PKL */}
        {selectedLocation && showTemplatePreview && (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Template Jurnal Tempat PKL Ini</h3>
              </div>

              {isLoadingTemplates ? (
                <div className="flex items-center justify-center py-8 gap-2">
                  <Spinner className="h-5 w-5 animate-spin" />
                  <span className="text-sm text-muted-foreground">Memuat template...</span>
                </div>
              ) : locationTemplates.length === 0 ? (
                <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <Info className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    Belum ada template jurnal aktif untuk tempat PKL ini. Gunakan tipe "Hanya Entry
                    Saja (Tanpa Value)" atau minta guru pembimbing membuat template untuk lokasi ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {locationTemplates.map(template => (
                    <div key={template.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-primary/10 text-blue-800 dark:bg-primary/15 dark:text-blue-300 border border-primary/25 dark:border-blue-800" variant="outline">
                            {template.teacher_name || 'Guru Pembimbing'}
                          </Badge>
                          <span className="text-sm font-semibold">{template.title}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">v{template.version}</Badge>
                      </div>

                      {template.fields.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">Template ini belum memiliki pertanyaan.</p>
                      ) : (
                        <div className="space-y-4 pl-1">
                          {template.fields.map(field => (
                            <div key={field.id} className="space-y-1.5">
                              <Label className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                                {field.label}
                                <span className="text-[10px] font-normal text-muted-foreground uppercase">({field.field_type})</span>
                                {field.required && (
                                  <span className="text-rose-600 text-[10px] font-normal">*wajib</span>
                                )}
                                {field.timeline_title && (
                                  <span className="text-[10px] font-normal text-primary">(judul timeline)</span>
                                )}
                              </Label>

                              {field.field_type === 'File Upload' ? (
                                <p className="text-xs text-muted-foreground italic">
                                  Field unggahan berkas dilewati pada jurnal massal.
                                </p>
                              ) : field.field_type === 'Textarea' ? (
                                <Textarea
                                  value={fieldValues[field.id] || ''}
                                  onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                                  rows={2}
                                  placeholder={`Nilai untuk "${field.label}"`}
                                />
                              ) : field.field_type === 'Number' ? (
                                <Input
                                  type="number"
                                  value={fieldValues[field.id] || ''}
                                  onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                                  placeholder={`Nilai untuk "${field.label}"`}
                                />
                              ) : field.field_type === 'Date' ? (
                                <Input
                                  type="date"
                                  value={fieldValues[field.id] || ''}
                                  onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                                />
                              ) : field.options && field.options.length > 0 ? (
                                <Select
                                  value={fieldValues[field.id] || ''}
                                  onValueChange={(val) => handleFieldValueChange(field.id, val)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder={`Pilih nilai untuk "${field.label}"`} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {field.options.map((opt, idx) => (
                                      <SelectItem key={idx} value={opt}>{opt}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Input
                                  type="text"
                                  value={fieldValues[field.id] || ''}
                                  onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                                  placeholder={`Nilai untuk "${field.label}"`}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    Nilai di atas hanya akan diisikan ke siswa yang gurunya memiliki template tersebut.
                    Siswa dengan guru lain tetap memakai template gurunya masing-masing.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-4">
            <h3 className="font-semibold mb-4">Pengaturan Jurnal</h3>

            <div className="space-y-2">
              <Label>Dari Tanggal</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Sampai Tanggal</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="present">Hadir</SelectItem>
                  <SelectItem value="leave">Izin</SelectItem>
                  <SelectItem value="sick">Sakit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Tipe Entry</Label>
              <Select value={entryType} onValueChange={(val: any) => setEntryType(val)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="empty">Hanya Entry Saja (Tanpa Value)</SelectItem>
                  <SelectItem value="template_default" disabled={selectedLocation ? isLoadingTemplates : false}>
                    Entry dengan Value Template
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {entryType === 'template_default' && (
              <div className="space-y-2">
                <Label>Nilai (Value) Default</Label>
                <Input
                  type="text"
                  placeholder="Misal: Hadir PKL, Kegiatan Harian"
                  value={defaultText}
                  onChange={(e) => setDefaultText(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Nilai ini dipakai untuk pertanyaan yang dibiarkan kosong. Isi nilai spesifik pada
                  form template di samping untuk mengisi per pertanyaan.
                </p>
              </div>
            )}

            <Button
              className="w-full mt-4"
              onClick={handleSubmit}
              disabled={isSubmitting || !selectedLocation || selectedStudentIds.length === 0}
            >
              {isSubmitting ? 'Memproses...' : 'Simpan Jurnal Massal'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
