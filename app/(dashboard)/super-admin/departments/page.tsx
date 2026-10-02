'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { getDepartments, addDepartment, updateDepartment, deleteDepartment } from '@/lib/api-monitoring';
import { GraduationCap, Plus, Edit2, Trash2 } from 'lucide-react';
import { Department } from '@/lib/types-monitoring';

export default function DepartmentsCRUDPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const list = await getDepartments();
        setDepartments(list);
      } catch (error) {
        console.error(error);
        toast.error('Gagal memuat daftar jurusan.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleOpenAdd = () => {
    setEditId(null);
    setName('');
    setIsOpen(true);
  };

  const handleOpenEdit = (dept: Department) => {
    setEditId(dept.id);
    setName(dept.name);
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Nama jurusan wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      if (editId) {
        await updateDepartment(editId, name.trim());
        toast.success('Jurusan berhasil diperbarui!');
      } else {
        await addDepartment(name.trim());
        toast.success('Jurusan baru berhasil dibuat!');
      }

      const list = await getDepartments();
      setDepartments(list);
      setIsOpen(false);
      setName('');
      setEditId(null);
    } catch (error) {
      console.error(error);
      toast.error('Gagal menyimpan jurusan. Pastikan nama jurusan unik.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus jurusan ini? Guru dan siswa di jurusan ini tidak akan terhapus, namun relasi jurusan mereka akan di-set menjadi kosong.')) return;

    try {
      await deleteDepartment(id);
      toast.success('Jurusan berhasil dihapus.');
      const list = await getDepartments();
      setDepartments(list);
    } catch (error) {
      console.error(error);
      toast.error('Gagal menghapus jurusan.');
    }
  };

  if (isLoading) {
    return <CatLoader label="Memuat kelola jurusan..." fullScreen />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Kelola Jurusan / Departemen" description="Daftarkan dan sunting bidang kejuruan yang ada di sekolah" kicker="Akademik" icon={<IconTile tone="info"><GraduationCap className="h-5 w-5" /></IconTile>} actions={<Button onClick={handleOpenAdd} className="cursor-pointer text-xs h-9 rounded-xl font-bold"><Plus className="h-4 w-4 mr-1.5" /> Tambah Jurusan</Button>} />

      <Card className="border border-border shadow-md">
        <CardContent className="p-0">
          {departments.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Jurusan</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Tanggal Dibuat</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((dept) => (
                  <TableRow key={dept.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6 flex items-center gap-2">
                      <GraduationCap className="h-4.5 w-4.5 text-muted-foreground" />
                      <span>{dept.name}</span>
                    </TableCell>
                    <TableCell className="text-sm py-4 text-muted-foreground">
                      {new Date(dept.createdAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      })}
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleOpenEdit(dept)}
                          className="h-8 w-8 hover:text-primary text-muted-foreground cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDelete(dept.id)}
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
              <GraduationCap className="h-10 w-10 text-muted-foreground/70" />
              <p className="font-bold">Belum ada jurusan yang terdaftar.</p>
              <p className="text-xs text-muted-foreground">Klik "Tambah Jurusan" untuk mulai mendaftarkan.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add/Edit */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editId ? 'Sunting Jurusan' : 'Tambah Jurusan Baru'}</DialogTitle>
            <DialogDescription>
              Tuliskan nama lengkap bidang kejuruan di bawah ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold">Nama Jurusan</Label>
              <Input
                id="name"
                placeholder="Contoh: Rekayasa Perangkat Lunak"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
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
                  'Simpan Jurusan'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
