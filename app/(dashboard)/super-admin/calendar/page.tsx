'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { 
  Select as UISelect, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { getCalendarEvents, addCalendarEvent, addCalendarEventRange, updateCalendarEvent, deleteCalendarEvent } from '@/lib/api-monitoring';
import { formatDateIndonesian, formatDate } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { CalendarDays, Plus, Edit2, Trash2 } from 'lucide-react';
import { CalendarEvent } from '@/lib/types-monitoring';

export default function CalendarEventsPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [type, setType] = useState<CalendarEvent['type']>('National Holiday');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const list = await getCalendarEvents();
        setEvents(list);
      } catch (error) {
        console.error(error);
        toast.error('Gagal memuat kalender libur global.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const resetForm = () => {
    setEditId(null);
    setTitle('');
    setDate('');
    setEndDate('');
    setType('National Holiday');
    setDescription('');
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsOpen(true);
  };

  const handleOpenEdit = (event: CalendarEvent) => {
    setEditId(event.id);
    setTitle(event.title);
    setDate(event.date);
    setEndDate('');
    setType(event.type);
    setDescription(event.description || '');
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) {
      toast.error('Judul dan Tanggal wajib diisi.');
      return;
    }

    if (!editId && endDate && new Date(endDate) < new Date(date)) {
      toast.error('Tanggal akhir tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setIsSaving(true);
    try {
      if (editId) {
        await updateCalendarEvent(editId, {
          title: title.trim(),
          date,
          type,
          description: description.trim() || null
        });
        toast.success('Acara kalender berhasil diperbarui!');
      } else if (endDate && endDate !== date) {
        const result = await addCalendarEventRange(
          title.trim(),
          date,
          endDate,
          type,
          description.trim() || null
        );
        if (result.inserted === 0) {
          toast.warning('Semua tanggal dalam rentang tersebut sudah terdaftar sebagai hari libur.');
        } else if (result.skipped > 0) {
          toast.success(`Berhasil menambah ${result.inserted} hari libur. ${result.skipped} tanggal dilewati karena sudah terdaftar.`);
        } else {
          toast.success(`Berhasil menambah ${result.inserted} hari libur (${formatDate(date)} – ${formatDate(endDate)}).`);
        }
      } else {
        await addCalendarEvent(
          title.trim(),
          date,
          type,
          description.trim() || null
        );
        toast.success('Acara kalender baru berhasil disimpan!');
      }

      const list = await getCalendarEvents();
      setEvents(list);
      setIsOpen(false);
      resetForm();
    } catch (error) {
      console.error(error);
      toast.error('Gagal menyimpan acara. Pastikan tidak ada duplikasi tanggal.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus acara kalender ini? Hari ini akan kembali menjadi hari kerja wajib PKL bagi siswa.')) return;

    try {
      await deleteCalendarEvent(id);
      toast.success('Acara kalender berhasil dihapus.');
      const list = await getCalendarEvents();
      setEvents(list);
    } catch (error) {
      console.error(error);
      toast.error('Gagal menghapus acara.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-primary animate-spin" />
        <span className="ml-3 text-muted-foreground text-sm">Memuat kelola kalender...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Kalender Hari Libur Global
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Kelola hari libur nasional, libur sekolah, atau kegiatan sekolah. Hari libur bersifat opsional — siswa tetap boleh presensi dan mengisi jurnal, dan tidak dihitung alpa</p>
        </div>
        <Button onClick={handleOpenAdd} className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer text-xs h-9">
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Hari Libur
        </Button>
      </div>

      <Card className="border border-border shadow-md">
        <CardContent className="p-0">
          {events.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/40/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3.5 pl-6">Tanggal</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Nama Hari Libur / Kegiatan</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Kategori</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Keterangan</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6">{formatDate(e.date)}</TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-foreground dark:text-muted-foreground">
                      {e.title}
                    </TableCell>
                    <TableCell className="py-4">
                      <Badge className={cn(
                        "text-[9px] font-semibold px-2 py-0.5 rounded-full border",
                        e.type === 'National Holiday' && "bg-rose-100 text-rose-850 dark:bg-rose-950 dark:text-rose-400 border-rose-250",
                        e.type === 'School Holiday' && "bg-amber-100 text-amber-850 dark:bg-amber-950 dark:text-amber-400 border-amber-250",
                        e.type === 'Exam Day' && "bg-primary/10 text-blue-850 dark:bg-primary/15 dark:text-primary border-blue-250",
                        e.type === 'School Event' && "bg-primary/10 text-primary dark:bg-primary/15 dark:text-primary border-primary/25",
                        e.type === 'Other' && "bg-muted/60 text-muted-foreground dark:bg-background dark:text-muted-foreground border-border"
                      )}>
                        {e.type === 'National Holiday' && 'Libur Nasional'}
                        {e.type === 'School Holiday' && 'Libur Sekolah'}
                        {e.type === 'Exam Day' && 'Ujian Sekolah'}
                        {e.type === 'School Event' && 'Kegiatan Sekolah'}
                        {e.type === 'Other' && 'Lainnya'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs py-4 text-muted-foreground max-w-[200px] truncate">
                      {e.description || '---'}
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleOpenEdit(e)}
                          className="h-8 w-8 hover:text-primary text-muted-foreground cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDelete(e.id)}
                          className="h-8 w-8 hover:text-rose-600 text-muted-foreground cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16 text-muted-foreground text-sm flex flex-col items-center justify-center gap-2">
              <CalendarDays className="h-10 w-10 text-muted-foreground/70" />
              <p className="font-bold">Belum ada hari libur global terdaftar.</p>
              <p className="text-xs text-muted-foreground">Klik "Tambah Hari Libur" untuk membuat pengecualian global.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add/Edit */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? 'Sunting Hari Libur' : 'Tambah Hari Libur Baru'}</DialogTitle>
            <DialogDescription>
              Tuliskan detail acara kalender atau pengecualian libur nasional.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="evt-title" className="text-xs font-semibold">Nama Hari Libur / Kegiatan</Label>
              <Input
                id="evt-title"
                placeholder="Contoh: Hari Raya Idul Fitri"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            {/* Date */}
            <div className="space-y-1.5">
              <Label htmlFor="evt-date" className="text-xs font-semibold">
                {editId ? 'Tanggal Libur' : 'Dari Tanggal (Mulai Libur)'}
              </Label>
              <Input
                id="evt-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {/* End Date (hanya saat tambah baru — mode rentang) */}
            {!editId && (
              <div className="space-y-1.5">
                <Label htmlFor="evt-end-date" className="text-xs font-semibold">
                  Sampai Tanggal (Opsional — untuk libur beberapa hari)
                </Label>
                <Input
                  id="evt-end-date"
                  type="date"
                  value={endDate}
                  min={date || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                />
                {endDate && endDate !== date && (
                  <p className="text-xs text-muted-foreground">
                    Libur akan dibuat untuk {(() => {
                      const start = new Date(date);
                      const end = new Date(endDate);
                      const diffDays = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
                      return diffDays;
                    })()} hari: {formatDate(date)} – {formatDate(endDate)}.
                    Tanggal yang sudah terdaftar akan dilewati.
                  </p>
                )}
              </div>
            )}

            {/* Event Type Select */}
            <div className="space-y-1.5">
              <Label htmlFor="evt-type" className="text-xs font-semibold">Kategori Libur</Label>
              <UISelect value={type} onValueChange={(val: any) => setType(val)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="National Holiday">Libur Nasional</SelectItem>
                  <SelectItem value="School Holiday">Libur Sekolah</SelectItem>
                  <SelectItem value="Exam Day">Ujian Sekolah</SelectItem>
                  <SelectItem value="School Event">Kegiatan Sekolah</SelectItem>
                  <SelectItem value="Other">Lainnya</SelectItem>
                </SelectContent>
              </UISelect>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="evt-desc" className="text-xs font-semibold">Keterangan Tambahan</Label>
              <Textarea
                id="evt-desc"
                placeholder="Berikan catatan singkat jika ada..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>

            <div className="pt-4 border-t border-border flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="cursor-pointer">
                Batal
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Spinner className="mr-1.5 h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Acara'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
