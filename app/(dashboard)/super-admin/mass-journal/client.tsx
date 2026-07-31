'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { addMassJournalAction } from '@/app/actions/journal-actions';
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
    if (entryType === 'template_default' && !defaultText.trim()) {
      toast.error('Nilai template (default text) tidak boleh kosong jika memilih tipe ini');
      return;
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
        defaultText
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
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                    <Input
                      placeholder="Cari siswa..."
                      className="pl-9 h-9"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="border rounded-md">
                  <div className="p-3 border-b bg-gray-50 dark:bg-gray-800 flex items-center gap-3">
                    <Checkbox
                      checked={selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                    <span className="text-sm font-medium">Pilih Semua ({filteredStudents.length} Siswa)</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-2">
                    {filteredStudents.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">Tidak ada siswa ditemukan</p>
                    ) : (
                      filteredStudents.map(student => (
                        <div key={student.id} className="flex items-center gap-3 p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md">
                          <Checkbox
                            checked={selectedStudentIds.includes(student.id)}
                            onCheckedChange={() => toggleStudent(student.id)}
                          />
                          <div>
                            <p className="text-sm font-medium">{student.full_name}</p>
                            <p className="text-xs text-gray-500">{student.nis} - {student.class}</p>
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
                  <SelectItem value="template_default">Entry dengan Value Template</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {entryType === 'template_default' && (
              <div className="space-y-2">
                <Label>Nilai (Value) Teks Template</Label>
                <Input
                  type="text"
                  placeholder="Misal: Hadir PKL, Kegiatan Harian"
                  value={defaultText}
                  onChange={(e) => setDefaultText(e.target.value)}
                />
                <p className="text-xs text-gray-500">Nilai ini akan diisikan ke semua form pertanyaan di template jurnal aktif.</p>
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
