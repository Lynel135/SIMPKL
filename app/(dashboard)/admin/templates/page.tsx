'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { 
  Select as UISelect, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { 
  getTeacherByUserId, 
  getTemplatesByTeacher, 
  saveAndActivateTemplate,
  getTeacherLocations,
  getActiveTemplateByTeacherAndLocation
} from '@/lib/api-monitoring';
import { formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  BookOpen, Plus, Trash2, CheckCircle2, 
  AlertCircle, History, Sparkles, MapPin, Info
} from 'lucide-react';
import { Teacher, JournalTemplate, JournalField, JournalFieldType } from '@/lib/types-monitoring';
import { Location } from '@/lib/types';

interface BuilderField {
  id: string; // Temporary ID for builder tracking
  label: string;
  fieldType: JournalFieldType;
  required: boolean;
  timelineTitle: boolean;
  options: string[]; // Options list for Select/Radio/Checkbox
}

export default function JournalTemplatesPage() {
  const { user } = useAuth();
  
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [templates, setTemplates] = useState<JournalTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTemplateLoading, setIsTemplateLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<BuilderField[]>([]);

  // Load awal profil guru & lokasi pendampingan
  useEffect(() => {
    async function initPage() {
      if (!user) return;
      try {
        const teacherProfile = await getTeacherByUserId(user.id);
        if (teacherProfile) {
          setTeacher(teacherProfile);
          
          // Ambil lokasi dampingan guru
          const locs = await getTeacherLocations(teacherProfile.id);
          setLocations(locs);
          
          // Muat semua riwayat template guru
          const list = await getTemplatesByTeacher(teacherProfile.id);
          setTemplates(list);
          
          if (locs.length > 0) {
            const defaultLocId = locs[0].id;
            setSelectedLocationId(defaultLocId);
            await loadTemplateForLocation(teacherProfile.id, defaultLocId);
          }
        }
      } catch (error) {
        console.error('Error loading template builder:', error);
        toast.error('Gagal memuat data awal.');
      } finally {
        setIsLoading(false);
      }
    }
    initPage();
  }, [user]);

  // Fungsi memuat template aktif untuk lokasi tertentu
  const loadTemplateForLocation = async (teacherId: string, locationId: string) => {
    setIsTemplateLoading(true);
    try {
      const active = await getActiveTemplateByTeacherAndLocation(teacherId, locationId);
      if (active) {
        setTitle(active.title);
        setDescription(active.description || '');
        const mappedFields = (active.fields || []).map((f, index) => ({
          id: f.id || String(index),
          label: f.label,
          fieldType: f.fieldType,
          required: f.required,
          timelineTitle: f.timelineTitle,
          options: f.options || []
        }));
        setFields(mappedFields);
      } else {
        // Reset ke default template baru jika tidak ada template aktif untuk lokasi ini
        setTitle('Jurnal Harian Magang');
        setDescription('Silakan isi aktivitas harian PKL Anda.');
        setFields([
          {
            id: '1',
            label: 'Aktivitas Harian',
            fieldType: 'Textarea',
            required: true,
            timelineTitle: true,
            options: []
          }
        ]);
      }
    } catch (err) {
      console.error('Error loading template for location:', err);
      toast.error('Gagal memuat template untuk lokasi ini.');
    } finally {
      setIsTemplateLoading(false);
    }
  };

  // Saat pilihan lokasi berubah
  const handleLocationChange = async (val: string) => {
    if (!teacher) return;
    setSelectedLocationId(val);
    await loadTemplateForLocation(teacher.id, val);
  };

  // Tambah field baru di list builder
  const handleAddField = () => {
    const newField: BuilderField = {
      id: String(Date.now()),
      label: '',
      fieldType: 'Text',
      required: false,
      timelineTitle: false,
      options: []
    };
    setFields(prev => [...prev, newField]);
  };

  // Hapus field dari list builder
  const handleRemoveField = (id: string) => {
    if (fields.length <= 1) {
      toast.error('Template minimal harus memiliki 1 field.');
      return;
    }
    setFields(prev => prev.filter(f => f.id !== id));
  };

  // Update properti field individu
  const handleUpdateField = (id: string, updates: Partial<BuilderField>) => {
    setFields(prev => prev.map(f => {
      if (f.id !== id) return f;
      
      const updated = { ...f, ...updates };

      // Jika field type diganti dan bukan select/checkbox/radio, hapus options
      if (updates.fieldType && !['Select', 'Radio', 'Checkbox'].includes(updates.fieldType)) {
        updated.options = [];
      } else if (updates.fieldType && ['Select', 'Radio', 'Checkbox'].includes(updates.fieldType) && (!f.options || f.options.length === 0)) {
        // Inisialisasi dengan satu pilihan kosong jika belum ada pilihan
        updated.options = [''];
      }

      return updated;
    }));
  };

  // Handle timeline title checklist (hanya boleh ada 1 field yang dicentang)
  const handleTimelineTitleChange = (id: string, checked: boolean) => {
    setFields(prev => prev.map(f => ({
      ...f,
      timelineTitle: f.id === id ? checked : false
    })));
  };

  // Simpan dan Aktifkan Template (Versioning otomatis)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher || !selectedLocationId) {
      toast.error('Data guru atau lokasi tidak valid.');
      return;
    }

    // VALIDASI FORM BUILDER
    if (!title.trim()) {
      toast.error('Judul template wajib diisi.');
      return;
    }

    // 1. Cek label kosong
    const hasEmptyLabels = fields.some(f => !f.label.trim());
    if (hasEmptyLabels) {
      toast.error('Semua label field wajib diisi.');
      return;
    }

    // 2. Cek apakah ada minimal 1 field yang ditandai timeline title
    const hasTimelineTitle = fields.some(f => f.timelineTitle);
    if (!hasTimelineTitle) {
      toast.error('Harus memilih minimal 1 field untuk dijadikan Judul Timeline aktivitas.');
      return;
    }

    // 3. Cek opsi untuk select/radio/checkbox
    const hasMissingOptions = fields.some(f => 
      ['Select', 'Radio', 'Checkbox'].includes(f.fieldType) && (!f.options || f.options.filter(o => o.trim()).length === 0)
    );
    if (hasMissingOptions) {
      toast.error('Field bertipe Pilihan (Dropdown, Radio, atau Checkbox) harus memiliki minimal 1 opsi.');
      return;
    }

    setIsSaving(true);
    try {
      // Petakan kembali field untuk database
      const formattedFields = fields.map((f, index) => {
        const optionsList = ['Select', 'Radio', 'Checkbox'].includes(f.fieldType)
          ? f.options.map(o => o.trim()).filter(Boolean)
          : undefined;

        return {
          label: f.label.trim(),
          fieldType: f.fieldType,
          required: f.required,
          position: index,
          timelineTitle: f.timelineTitle,
          options: optionsList
        };
      });

      const updated = await saveAndActivateTemplate(
        teacher.id,
        selectedLocationId,
        title.trim(),
        description.trim(),
        formattedFields
      );

      // Refresh list riwayat template
      const list = await getTemplatesByTeacher(teacher.id);
      setTemplates(list);

      toast.success(`Template berhasil diperbarui ke Versi ${updated.version}!`);
    } catch (error) {
      console.error('Error activating template:', error);
      toast.error('Gagal mengaktifkan template.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Menyiapkan form builder...</span>
      </div>
    );
  }

  // Jika guru belum mendampingi lokasi mana pun
  if (locations.length === 0) {
    return (
      <div className="max-w-2xl mx-auto mt-10">
        <Card className="border-dashed border-2 border-gray-300 dark:border-gray-800">
          <CardContent className="flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div className="bg-blue-100 dark:bg-blue-950 p-4 rounded-full text-blue-600 dark:text-blue-400">
              <Info className="h-10 w-10 animate-bounce" />
            </div>
            <CardTitle>Belum Ada Lokasi PKL Dampingan</CardTitle>
            <p className="text-sm text-gray-500 max-w-md leading-relaxed">
              Anda belum mendampingi lokasi PKL mana pun. Hubungan ini terbentuk ketika Super Admin mendaftarkan murid bimbingan Anda dan mengaitkan murid tersebut ke suatu lokasi PKL.
            </p>
            <p className="text-xs text-gray-400 max-w-sm">
              Setelah murid bimbingan Anda terdaftar dengan lokasi PKL, menu rancang template jurnal ini akan otomatis terbuka sesuai lokasi dampingan Anda.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Form Builder Section */}
      <div className="lg:col-span-2 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              Rancang Template Jurnal
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Buat kuesioner pengisian harian siswa bimbingan sesuai lokasi PKL</p>
          </div>

          {/* Lokasi PKL Dampingan Selection Dropdown */}
          <div className="flex items-center gap-2 bg-white dark:bg-gray-900 p-2 rounded-lg border border-gray-200 dark:border-gray-800 shadow-sm min-w-[200px]">
            <MapPin className="h-4 w-4 text-blue-600 shrink-0" />
            <div className="flex-1">
              <Label className="text-[10px] uppercase font-bold text-gray-400">Lokasi PKL</Label>
              <UISelect value={selectedLocationId} onValueChange={handleLocationChange}>
                <SelectTrigger className="h-8 border-none p-0 focus:ring-0 text-xs font-semibold shadow-none bg-transparent">
                  <SelectValue placeholder="Pilih Lokasi PKL" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id} className="text-xs">
                      {loc.name} ({loc.type === 'onsite' ? 'Onsite' : 'Remote'})
                    </SelectItem>
                  ))}
                </SelectContent>
              </UISelect>
            </div>
          </div>
        </div>

        <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
          <CardContent className="pt-6 relative">
            
            {isTemplateLoading && (
              <div className="absolute inset-0 bg-white/60 dark:bg-gray-950/60 z-10 flex items-center justify-center rounded-xl backdrop-blur-[1px]">
                <div className="text-center space-y-2">
                  <Spinner className="h-6 w-6 text-blue-600 animate-spin mx-auto" />
                  <p className="text-xs text-gray-500 font-medium">Memuat template lokasi...</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Template Meta */}
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="title" className="text-sm font-bold">Judul Jurnal</Label>
                  <Input
                    id="title"
                    placeholder="Contoh: Jurnal Harian Siswa Magang"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="desc" className="text-sm font-bold">Deskripsi Petunjuk</Label>
                  <Textarea
                    id="desc"
                    placeholder="Berikan instruksi pengisian jurnal kepada siswa..."
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              {/* Fields Builder */}
              <div className="space-y-4 pt-4 border-t border-gray-250 dark:border-gray-800">
                <div className="flex justify-between items-center">
                  <Label className="text-sm font-bold text-gray-800 dark:text-gray-200">Daftar Pertanyaan / Field Input</Label>
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={handleAddField}
                    className="h-8 text-xs cursor-pointer"
                  >
                    <Plus className="h-4 w-4 mr-1" /> Tambah Field
                  </Button>
                </div>

                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                  {fields.map((f, index) => {
                    const isSelectableType = ['Select', 'Radio', 'Checkbox'].includes(f.fieldType);

                    return (
                      <div 
                        key={f.id} 
                        className="p-4 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-850 rounded-xl relative group space-y-4"
                      >
                        {/* Remove Field Button */}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveField(f.id)}
                          className="absolute right-2 top-2 text-gray-400 hover:text-rose-600 h-8 w-8 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {/* Field Label */}
                          <div className="sm:col-span-2 space-y-1.5">
                            <Label className="text-xs font-semibold">Label Pertanyaan</Label>
                            <Input
                              placeholder="Contoh: Tuliskan tugas Anda hari ini..."
                              value={f.label}
                              onChange={(e) => handleUpdateField(f.id, { label: e.target.value })}
                            />
                          </div>

                          {/* Field Type */}
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Tipe Input</Label>
                            <UISelect
                              value={f.fieldType}
                              onValueChange={(val: JournalFieldType) => handleUpdateField(f.id, { fieldType: val })}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Text">Teks Pendek</SelectItem>
                                <SelectItem value="Textarea">Paragraf</SelectItem>
                                <SelectItem value="Number">Angka</SelectItem>
                                <SelectItem value="Date">Tanggal</SelectItem>
                                <SelectItem value="Select">Pilihan Dropdown</SelectItem>
                                <SelectItem value="Radio">Pilihan Tunggal (Radio)</SelectItem>
                                <SelectItem value="Checkbox">Pilihan Banyak (Checkbox)</SelectItem>
                                <SelectItem value="File Upload">Unggah Berkas</SelectItem>
                              </SelectContent>
                            </UISelect>
                          </div>
                        </div>

                        {/* Options Input (Dynamic row-by-row lists instead of comma-separated string) */}
                        {isSelectableType && (
                          <div className="space-y-2 animate-in fade-in duration-200">
                            <Label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                              Daftar Pilihan (Opsi Dropdown/Radio/Checkbox)
                            </Label>
                            <div className="space-y-2">
                              {(f.options || ['']).map((opt, optIdx) => (
                                <div key={optIdx} className="flex items-center gap-2">
                                  <Input
                                    placeholder={`Pilihan ${optIdx + 1}`}
                                    value={opt}
                                    onChange={(e) => {
                                      const newOpts = [...(f.options || [''])];
                                      newOpts[optIdx] = e.target.value;
                                      handleUpdateField(f.id, { options: newOpts });
                                    }}
                                    className="h-8 text-xs flex-1"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      const currentOpts = f.options || [''];
                                      if (currentOpts.length <= 1) {
                                        toast.error('Minimal harus ada 1 pilihan.');
                                        return;
                                      }
                                      const newOpts = currentOpts.filter((_, idx) => idx !== optIdx);
                                      handleUpdateField(f.id, { options: newOpts });
                                    }}
                                    className="h-8 w-8 text-gray-400 hover:text-rose-600 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const currentOpts = f.options || [];
                                  handleUpdateField(f.id, { options: [...currentOpts, ''] });
                                }}
                                className="h-7 text-[10px] cursor-pointer"
                              >
                                <Plus className="h-3 w-3 mr-1" /> Tambah Pilihan
                              </Button>
                            </div>
                          </div>
                        )}

                        {/* Constraints Checkboxes */}
                        <div className="flex gap-4 items-center pt-2">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`req-${f.id}`}
                              checked={f.required}
                              onCheckedChange={(checked) => handleUpdateField(f.id, { required: !!checked })}
                            />
                            <Label htmlFor={`req-${f.id}`} className="text-xs font-normal cursor-pointer select-none">
                              Wajib diisi
                            </Label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`tl-${f.id}`}
                              checked={f.timelineTitle}
                              onCheckedChange={(checked) => handleTimelineTitleChange(f.id, !!checked)}
                            />
                            <Label htmlFor={`tl-${f.id}`} className="text-xs font-normal cursor-pointer select-none text-blue-600 dark:text-blue-400">
                              Jadikan Judul Timeline
                            </Label>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-gray-250 dark:border-gray-800 flex gap-3">
                <Button 
                  type="submit" 
                  className="w-full bg-blue-600 hover:bg-blue-700 cursor-pointer"
                  disabled={isSaving || isTemplateLoading}
                >
                  {isSaving ? (
                    <>
                      <Spinner className="mr-2 h-4 w-4 animate-spin" />
                      Menyimpan & Mengaktifkan...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Simpan & Aktifkan Template
                    </>
                  )}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>
      </div>

      {/* History Side Panel */}
      <div className="lg:col-span-1 space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <History className="h-5 w-5 text-gray-500" />
            Riwayat Versi
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">Semua template yang pernah diterbitkan</p>
        </div>

        <div className="space-y-4 max-h-[700px] overflow-y-auto pr-1">
          {templates.length > 0 ? (
            templates.map(t => (
              <Card 
                key={t.id} 
                className={cn(
                  "border shadow-sm transition-all duration-200",
                  t.isActive 
                    ? "border-emerald-400 dark:border-emerald-800 bg-emerald-50/10 dark:bg-emerald-950/5 ring-1 ring-emerald-400 dark:ring-emerald-800" 
                    : "border-gray-200 dark:border-gray-850 bg-white dark:bg-gray-900"
                )}
              >
                <CardHeader className="p-4 flex flex-row items-start justify-between space-y-0 pb-2">
                  <div>
                    <h3 className="font-bold text-sm">Versi {t.version}</h3>
                    <p className="text-[10px] text-gray-500">{formatDateIndonesian(t.createdAt.split('T')[0])}</p>
                  </div>
                  {t.isActive ? (
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-semibold border-emerald-250">
                      Aktif
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-gray-400 border-gray-300 text-[10px] px-2 py-0.5 rounded-full font-medium">
                      Arsip
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="p-4 pt-0 text-xs text-gray-600 dark:text-gray-450 space-y-3">
                  
                  {/* Bagian Badge Lokasi */}
                  <div className="flex items-center gap-1 text-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 p-1.5 rounded-md border border-blue-100 dark:border-blue-900/50">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="font-semibold truncate">{t.locationName}</span>
                  </div>

                  <div className="border-t border-gray-100 dark:border-gray-800 pt-2 space-y-1">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">{t.title}</p>
                    <p className="text-[10px] leading-relaxed text-gray-400">{t.description || 'Tidak ada deskripsi.'}</p>
                  </div>
                  <div className="space-y-1 bg-gray-50 dark:bg-gray-950 p-2 rounded-lg border border-gray-100 dark:border-gray-850">
                    <p className="font-bold text-[9px] uppercase tracking-wide text-gray-400">Daftar Field ({t.fields?.length}):</p>
                    <ul className="list-disc list-inside space-y-0.5 text-[10px] text-gray-500">
                      {t.fields?.map(f => (
                        <li key={f.id} className="truncate">
                          <span className="font-medium text-gray-600 dark:text-gray-400">{f.label}</span> ({f.fieldType})
                          {f.timelineTitle && <span className="text-blue-500 ml-1 font-bold">[TL]</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-center py-10 text-gray-500 text-xs">Belum ada riwayat template.</div>
          )}
        </div>
      </div>

    </div>
  );
}
