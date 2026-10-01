'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { addMassAttendanceAction } from '@/app/actions/mass-attendance-actions';

interface MassAttendanceClientProps {
  locations: { id: string; name: string }[];
  students: {
    id: string;
    user_id: string;
    location_id: string;
    full_name: string;
    nis: string;
    class: string;
  }[];
}

export function MassAttendanceClient({ locations, students }: MassAttendanceClientProps) {
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<'on_time' | 'izin' | 'sakit'>('on_time');
  const [checkInTime, setCheckInTime] = useState<string>('07:00');
  const [checkOutTime, setCheckOutTime] = useState<string>('16:00');
  
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter students based on selected location
  const filteredStudents = selectedLocation 
    ? students.filter(s => s.location_id === selectedLocation) 
    : [];

  const handleLocationChange = (val: string) => {
    setSelectedLocation(val);
    setSelectedStudents([]);
  };

  const toggleStudent = (userId: string) => {
    if (selectedStudents.includes(userId)) {
      setSelectedStudents(selectedStudents.filter(id => id !== userId));
    } else {
      setSelectedStudents([...selectedStudents, userId]);
    }
  };

  const toggleAll = () => {
    if (selectedStudents.length === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents.map(s => s.user_id));
    }
  };

  const handleSubmit = async () => {
    if (!selectedLocation) return toast.error('Pilih tempat PKL terlebih dahulu');
    if (selectedStudents.length === 0) return toast.error('Pilih minimal satu siswa');
    if (!startDate || !endDate) return toast.error('Rentang tanggal harus diisi');
    
    if (new Date(startDate) > new Date(endDate)) {
      return toast.error('Tanggal mulai tidak boleh lebih besar dari tanggal akhir');
    }

    if (status === 'on_time' && (!checkInTime || !checkOutTime)) {
      return toast.error('Jam Masuk dan Jam Pulang harus diisi jika status Hadir');
    }

    setIsSubmitting(true);
    try {
      const res = await addMassAttendanceAction(
        selectedLocation,
        selectedStudents,
        startDate,
        endDate,
        status,
        status === 'on_time' ? checkInTime : null,
        status === 'on_time' ? checkOutTime : null
      );

      if (res.success) {
        toast.success(`Berhasil menambahkan absensi untuk ${selectedStudents.length} siswa`);
        setSelectedStudents([]); // Reset selection after success
      } else {
        toast.error('Gagal menambahkan absensi: ' + res.error);
      }
    } catch (err: any) {
      toast.error('Terjadi kesalahan: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Kolom Kiri: Form Konfigurasi */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Konfigurasi Absen Massal</CardTitle>
            <CardDescription>Pilih tempat PKL, rentang tanggal, dan status absensi.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            
            <div className="space-y-2">
              <Label>Tempat PKL</Label>
              <Select value={selectedLocation} onValueChange={handleLocationChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Tempat PKL..." />
                </SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div className="space-y-2">
              <Label>Status Absensi</Label>
              <Select value={status} onValueChange={(val: 'on_time' | 'izin' | 'sakit') => setStatus(val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_time">Hadir</SelectItem>
                  <SelectItem value="izin">Izin</SelectItem>
                  <SelectItem value="sakit">Sakit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {status === 'on_time' && (
              <div className="grid grid-cols-2 gap-4 bg-muted/40 p-3 rounded-md border border-border">
                <div className="space-y-2">
                  <Label className="text-xs">Jam Masuk (Format 24 Jam)</Label>
                  <Input 
                    type="time" 
                    value={checkInTime} 
                    onChange={(e) => setCheckInTime(e.target.value)} 
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Jam Pulang (Format 24 Jam)</Label>
                  <Input 
                    type="time" 
                    value={checkOutTime} 
                    onChange={(e) => setCheckOutTime(e.target.value)} 
                  />
                </div>
              </div>
            )}

            <Button 
              className="w-full mt-4" 
              onClick={handleSubmit}
              disabled={isSubmitting || !selectedLocation || selectedStudents.length === 0}
            >
              {isSubmitting ? 'Menyimpan...' : `Simpan Absensi (${selectedStudents.length} Siswa)`}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Kolom Kanan: Pemilihan Siswa */}
      <div className="lg:col-span-2 space-y-6">
        <Card className="h-full min-h-[400px]">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Daftar Siswa</CardTitle>
              <CardDescription>Pilih siswa yang akan diinput absensinya. {filteredStudents.length > 0 && `(${filteredStudents.length} siswa ditemukan)`}</CardDescription>
            </div>
            {filteredStudents.length > 0 && (
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selectedStudents.length === filteredStudents.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {!selectedLocation ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground bg-muted/40 rounded-lg border border-dashed border-border">
                <p>Silakan pilih tempat PKL terlebih dahulu untuk melihat daftar siswa.</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground bg-muted/40 rounded-lg border border-dashed border-border">
                <p>Tidak ada siswa di tempat PKL ini.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto p-1">
                {filteredStudents.map(student => (
                  <div 
                    key={student.user_id} 
                    className={`flex items-start space-x-3 p-3 border rounded-lg transition-colors cursor-pointer ${selectedStudents.includes(student.user_id) ? 'bg-primary/5 border-primary/25 dark:bg-blue-900/20 dark:border-blue-800' : 'hover:bg-muted/40 dark:border-border dark:hover:bg-card'}`}
                    onClick={() => toggleStudent(student.user_id)}
                  >
                    <Checkbox 
                      checked={selectedStudents.includes(student.user_id)} 
                      onCheckedChange={() => toggleStudent(student.user_id)}
                      className="mt-1"
                    />
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">{student.full_name}</p>
                      <p className="text-xs text-muted-foreground">NIS: {student.nis} • Kelas: {student.class}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
