'use client';

import { useState, useMemo, useEffect } from 'react';
import { getAllAttendance, getStudents, approveLeave, rejectLeave } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { formatDate, formatTime, getDetailedCheckInStatus, getDetailedCheckOutStatus } from '@/lib/helpers';
import { STATUS_COLORS, CHECK_IN_STATUS_LABEL, CHECK_OUT_STATUS_LABEL } from '@/lib/constants';
import { Search } from 'lucide-react';
import { Attendance, User } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { Camera } from 'lucide-react';

export function AttendanceRecords() {
  const [allAttendance, setAllAttendance] = useState<Attendance[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const fetchedAttendance = await getAllAttendance();
      const fetchedStudents = await getStudents();
      setAllAttendance(fetchedAttendance);
      setStudents(fetchedStudents);
      setIsLoading(false);
    };
    fetchData();
  }, []);

  const filteredRecords = useMemo(() => {
    return allAttendance
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((record) => {
        const student = students.find(s => s.id === record.studentId);
        const matchSearch =
          student?.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (student?.nis || '').toLowerCase().includes(searchQuery.toLowerCase());
        
        const ciBase = getDetailedCheckInStatus(record.checkInTime);
        const ciStatus = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status) ? record.status : ciBase;
        
        const coStatus = getDetailedCheckOutStatus(record.checkOutTime);
        const matchStatus = filterStatus === 'all' || ciStatus === filterStatus || coStatus === filterStatus;
        
        return matchSearch && matchStatus;
      });
  }, [allAttendance, students, searchQuery, filterStatus]);

  const handleApprove = async (id: string, type: string) => {
    try {
      const finalStatus = type === 'pending_izin' ? 'izin' : 'sakit';
      await approveLeave(id, finalStatus);
      setAllAttendance(prev => prev.map(a => a.id === id ? { ...a, status: finalStatus as any } : a));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyetujui izin');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await rejectLeave(id);
      setAllAttendance(prev => prev.map(a => a.id === id ? { ...a, status: 'absent' } : a));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menolak izin');
    }
  };


  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">Catatan Absensi</h2>

          {/* Search and Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Cari nama atau NIS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger>
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="on_time">Tepat Waktu</SelectItem>
                <SelectItem value="late">Terlambat</SelectItem>
                <SelectItem value="early">Pulang Awal</SelectItem>
                <SelectItem value="absent">Alpa / Belum Masuk</SelectItem>
                <SelectItem value="no_checkout">Belum Checkout</SelectItem>
                <SelectItem value="izin">Izin</SelectItem>
                <SelectItem value="sakit">Sakit</SelectItem>
                <SelectItem value="pending_izin">Pending Izin</SelectItem>
                <SelectItem value="pending_sakit">Pending Sakit</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center p-8"><Spinner /></div>
        ) : filteredRecords.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">Tidak ada catatan absensi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Tanggal</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Siswa</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Check-in</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Check-out</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Foto</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Status Masuk</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Status Keluar</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Keterangan / Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => {
                  const student = students.find(s => s.id === record.studentId);
                  return (
                    <tr key={record.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="py-3 px-4 text-gray-700 dark:text-gray-300">{formatDate(record.date)}</td>
                      <td className="py-3 px-4">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-gray-100">{student?.fullName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{student?.nis}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-700 dark:text-gray-300">{formatTime(record.checkInTime)}</td>
                      <td className="py-3 px-4 text-gray-700 dark:text-gray-300">{formatTime(record.checkOutTime)}</td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          {record.checkInPhoto && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="h-7 text-[10px] px-2 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900/50 dark:text-blue-400 dark:hover:bg-blue-900/20"
                              onClick={() => setSelectedPhoto({ url: record.checkInPhoto!, title: `Foto Masuk - ${student?.fullName}` })}
                            >
                              Masuk
                            </Button>
                          )}
                          {record.checkOutPhoto && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="h-7 text-[10px] px-2 border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-900/50 dark:text-orange-400 dark:hover:bg-orange-900/20"
                              onClick={() => setSelectedPhoto({ url: record.checkOutPhoto!, title: `Foto Pulang - ${student?.fullName}` })}
                            >
                              Pulang
                            </Button>
                          )}
                          {!record.checkInPhoto && !record.checkOutPhoto && (
                            <span className="text-gray-300 dark:text-gray-700">-</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {(() => {
                           const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status);
                           const statusToUse = isLeave ? record.status : getDetailedCheckInStatus(record.checkInTime);
                           return (
                             <Badge className={STATUS_COLORS[statusToUse as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-800'}>
                               {(CHECK_IN_STATUS_LABEL as any)[statusToUse] || statusToUse}
                             </Badge>
                           );
                        })()}
                      </td>
                      <td className="py-3 px-4">
                        {['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status) ? (
                          <span className="text-gray-400">-</span>
                        ) : (
                          <Badge className={STATUS_COLORS[getDetailedCheckOutStatus(record.checkOutTime)]}>
                            {CHECK_OUT_STATUS_LABEL[getDetailedCheckOutStatus(record.checkOutTime)]}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {record.reason && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 truncate max-w-[150px]" title={record.reason}>
                            "{record.reason}"
                          </p>
                        )}
                        {record.status === 'pending_izin' || record.status === 'pending_sakit' ? (
                          <div className="flex items-center gap-2">
                            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white" onClick={() => handleApprove(record.id, record.status)}>Setuju</Button>
                            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => handleReject(record.id)}>Tolak</Button>
                          </div>
                        ) : record.reason ? (
                          <span className="text-xs text-gray-400 dark:text-gray-500">Telah Disetujui / Otomatis</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Dialog open={!!selectedPhoto} onOpenChange={(open) => !open && setSelectedPhoto(null)}>
          <DialogContent className="max-w-md sm:max-w-lg overflow-hidden p-0 border-none bg-transparent shadow-none">
            <DialogTitle className="sr-only">{selectedPhoto?.title}</DialogTitle>
            {selectedPhoto && (
              <div className="relative flex flex-col items-center">
                 <div className="bg-white dark:bg-gray-900 rounded-lg overflow-hidden shadow-2xl border dark:border-gray-800">
                    <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                      <h3 className="font-semibold text-gray-900 dark:text-gray-100">{selectedPhoto.title}</h3>
                    </div>
                    <div className="p-2">
                      <Image 
                        src={selectedPhoto.url} 
                        alt="Potret Absensi" 
                        width={600} 
                        height={800} 
                        className="rounded-md w-full h-auto max-h-[70vh] object-contain"
                        unoptimized
                      />
                    </div>
                 </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Card>
  );
}
