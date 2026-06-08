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
  saveAndActivateTemplate 
} from '@/lib/api-monitoring';
import { formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  BookOpen, Plus, Trash2, CheckCircle2, 
  AlertCircle, History, Sparkles, HelpCircle 
} from 'lucide-react';
import { Teacher, JournalTemplate, JournalField, JournalFieldType } from '@/lib/types-monitoring';

interface BuilderField {
  id: string; // Temporary ID for builder tracking
  label: string;
  fieldType: JournalFieldType;
  required: boolean;
  timelineTitle: boolean;
  optionsString: string; // Comma-separated options for Select/Radio/Checkbox
}

export default function JournalTemplatesPage() {
  const { user } = useAuth();
  
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [templates, setTemplates] = useState<JournalTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<BuilderField[]>([]);

  useEffect(() => {
    async function loadTemplates() {
      if (!user) return;
      try {
        const teacherProfile = await getTeacherByUserId(user.id);
        if (teacherProfile) {
          setTeacher(teacherProfile);
          
          const list = await getTemplatesByTeacher(teacherProfile.id);
          setTemplates(list);
          
          // Muat data dari template aktif saat ini sebagai form awal
          const active = list.find(t => t.isActive);
          if (active) {
            setTitle(active.title);
            setDescription(active.description || '');
            const mappedFields = (active.fields || []).map((f, index) => ({
              id: f.id || String(index),
              label: f.label,
              fieldType: f.fieldType,
              required: f.required,
              timelineTitle: f.timelineTitle,
              optionsString: f.options ? f.options.join(', ') : ''
            }));
            setFields(mappedFields);
          } else {
            // Default first field
            setTitle('Jurnal Harian Magang');
            setDescription('Silakan isi aktivitas harian PKL Anda.');
            setFields([
              {
                id: '1',
                label: 'Aktivitas Harian',
                fieldType: 'Textarea',
                required: true,
                timelineTitle: true,
                optionsString: ''
              }
            ]);
          }
        }
      } catch (error) {
        console.error('Error loading template builder:', error);
        toast.error('Gagal memuat data template.');
      } finally {
        setIsLoading(false);
      }
    }
    loadTemplates();
  }, [user]);

  // Tambah field baru di list builder
  const handleAddField = () => {
    const newField: BuilderField = {
      id: String(Date.now()),
      label: '',
      fieldType: 'Text',
      required: false,
      timelineTitle: false,
      optionsString: ''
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

      // Jika field type diganti dan bukan select/checkbox/radio, hapus option string
      if (updates.fieldType && !['Select', 'Radio', 'Checkbox'].includes(updates.fieldType)) {
        updated.optionsString = '';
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
    if (!teacher) return;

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
      ['Select', 'Radio', 'Checkbox'].includes(f.fieldType) && !f.optionsString.trim()
    );
    if (hasMissingOptions) {
      toast.error('Field bertipe Select, Radio, atau Checkbox harus memiliki daftar pilihan.');
      return;
    }

    setIsSaving(true);
    try {
      // Petakan kembali field untuk database
      const formattedFields = fields.map((f, index) => {
        const optionsList = ['Select', 'Radio', 'Checkbox'].includes(f.fieldType)
          ? f.optionsString.split(',').map(o => o.trim()).filter(Boolean)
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
        title.trim(),
        description.trim(),
        formattedFields
      );

      // Refresh list template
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Form Builder Section */}
      <div className="lg:col-span-2 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              Rancang Template Jurnal
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Buat kuesioner pengisian harian siswa bimbingan Anda</p>
          </div>
        </div>

        <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
          <CardContent className="pt-6">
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

                        {/* Options Input (Only visible for choice type fields) */}
                        {isSelectableType && (
                          <div className="space-y-1.5 animate-in fade-in duration-200">
                            <Label className="text-xs font-semibold">Daftar Pilihan (Pisahkan dengan koma)</Label>
                            <Input
                              placeholder="Pilihan 1, Pilihan 2, Pilihan 3..."
                              value={f.optionsString}
                              onChange={(e) => handleUpdateField(f.id, { optionsString: e.target.value })}
                            />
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
                  disabled={isSaving}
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
