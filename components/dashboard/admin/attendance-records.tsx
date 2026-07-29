'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { 
  getAttendanceByDate, getStudents, getAdmins, approveLeave, rejectLeave,
  updateAttendance, updateAttendanceBulk, getAttendancePhotos 
} from '@/lib/api';
import { getStudentSupervisorsMapping, StudentSupervisorMap } from '@/lib/api-monitoring';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Search, Camera, Users, CheckCircle2, Clock, AlertTriangle, FileText } from 'lucide-react';
import { Attendance, User } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { MonthlyRecapDialog } from './monthly-recap-dialog';
import { MassAttendanceDialog } from './manual-holiday-dialog';

// ── Helper localStorage Cache (TTL 24 jam) ────────────────────────────────────
const PHOTO_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 jam dalam milidetik

function getCachedPhoto(attendanceId: string, type: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = `photo_${attendanceId}_${type}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.timestamp > PHOTO_CACHE_TTL) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.url;
  } catch { return null; }
}

function setCachedPhoto(attendanceId: string, type: string, url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `photo_${attendanceId}_${type}`;
    localStorage.setItem(key, JSON.stringify({ url, timestamp: Date.now() }));
  } catch { /* localStorage penuh — abaikan */ }
}

export function AttendanceRecords() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [allAttendance, setAllAttendance] = useState<Attendance[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<StudentSupervisorMap[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterRange, setFilterRange] = useState<string>('all');
  const [filterSupervisor, setFilterSupervisor] = useState<string>('all');

  // State foto on-demand (lazy load)
  const [photoModal, setPhotoModal] = useState<{
    attendanceId: string; type: 'in' | 'out'; title: string;
    url: string | null; loading: boolean;
  } | null>(null);

  // Checkbox select states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Edit status states (Dialog)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingAttendanceIds, setEditingAttendanceIds] = useState<string[]>([]);
  const [newStatusIn, setNewStatusIn] = useState<string>('keep');
  const [newStatusOut, setNewStatusOut] = useState<string>('keep');
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string>('');
  const [isFetchingHistory, setIsFetchingHistory] = useState(false);
  const [isMonthlyRecapOpen, setIsMonthlyRecapOpen] = useState(false);
  const [isMassAttendanceOpen, setIsMassAttendanceOpen] = useState(false);

  const getLocalDateString = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const todayStr = getLocalDateString(new Date());
        const [fetchedAttendance, fetchedStudents, fetchedAdmins, fetchedMap] = await Promise.all([
          getAttendanceByDate(todayStr),
          getStudents(),
          getAdmins(),
          getStudentSupervisorsMapping()
        ]);
        setAllAttendance(fetchedAttendance);
        setStudents(fetchedStudents);
        setSupervisors(fetchedAdmins);
        setSupervisorsMap(fetchedMap);
      } catch (err) {
        console.error("Gagal memuat data:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleFetchHistory = async () => {
    if (!selectedHistoryDate) return;
    setIsFetchingHistory(true);
    try {
      const data = await getAttendanceByDate(selectedHistoryDate);
      setAllAttendance(data);
    } catch (err) {
      alert("Gagal memuat riwayat absensi");
    } finally {
      setIsFetchingHistory(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const todayStr = getLocalDateString(new Date());

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const oneWeekAgoStr = getLocalDateString(oneWeekAgo);

    const oneMonthAgo = new Date();
    oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
    const oneMonthAgoStr = getLocalDateString(oneMonthAgo);

    return allAttendance
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((record) => {
        const student = students.find(s => s.id === record.studentId);
        
        // 1. Search filter
        const matchSearch =
          !student ||
          student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (student.nis || '').toLowerCase().includes(searchQuery.toLowerCase());
        
        // 2. Status filter
        const ciBase = record.customStatusIn || getDetailedCheckInStatus(record.checkInTime);
        const ciStatus = ['izin', 'sakit', 'pending_izin', 'pending_sakit', 'libur'].includes(record.status) ? record.status : ciBase;
        const coStatus = record.customStatusOut || getDetailedCheckOutStatus(record.checkOutTime);
        const matchStatus = filterStatus === 'all' || ciStatus === filterStatus || coStatus === filterStatus;

        // 3. Range filter
        let matchRange = true;
        if (filterRange === '1day') {
          matchRange = record.date === todayStr;
        } else if (filterRange === '1week') {
          matchRange = record.date >= oneWeekAgoStr;
        } else if (filterRange === '1month') {
          matchRange = record.date >= oneMonthAgoStr;
        }

        // 4. Supervisor filter
        let matchSupervisor = true;
        if (filterSupervisor !== 'all') {
          const studentMap = student ? supervisorsMap.find(m => m.studentUserId === student.id) : null;
          const studentSupervisorIds = studentMap ? studentMap.supervisorUserIds : [];
          
          if (filterSupervisor === 'none') {
            matchSupervisor = studentSupervisorIds.length === 0;
          } else {
            matchSupervisor = studentSupervisorIds.includes(filterSupervisor);
          }
        }
        
        return matchSearch && matchStatus && matchRange && matchSupervisor;
      });
  }, [allAttendance, students, searchQuery, filterStatus, filterRange, filterSupervisor, supervisorsMap]);

  const stats = useMemo(() => {
    let onTime = 0;
    let late = 0;
    let leave = 0;
    let absent = 0;
    let noCheckout = 0;
    let libur = 0;

    filteredRecords.forEach((record) => {
      const isLibur = record.status === 'libur' || (record.status === 'absent' && record.reason?.toLowerCase().includes('libur'));
      const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status) || isLibur;
      
      if (isLibur) {
        libur++;
      } else if (isLeave) {
        leave++;
      } else if (record.status === 'absent' && !isLibur) {
        absent++;
      } else {
        const ciBase = record.customStatusIn || getDetailedCheckInStatus(record.checkInTime);
        if (ciBase === 'late') {
          late++;
        } else if (ciBase === 'on_time') {
          onTime++;
        }

        const coStatus = record.customStatusOut || getDetailedCheckOutStatus(record.checkOutTime);
        if (coStatus === 'no_checkout') {
          noCheckout++;
        }
      }
    });

    return {
      total: filteredRecords.length,
      onTime,
      late,
      leave,
      absent,
      noCheckout,
      libur,
    };
  }, [filteredRecords]);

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

  const handleSaveStatus = async () => {
    if (editingAttendanceIds.length === 0) return;
    setIsSavingStatus(true);
    try {
      const updates: Partial<Attendance> = {};
      
      // Jika keep, jangan update field tersebut.
      // Jika original, kirim null untuk hapus override status kustom
      if (newStatusIn !== 'keep') {
        updates.customStatusIn = newStatusIn === 'original' ? null : newStatusIn;
      }
      if (newStatusOut !== 'keep') {
        updates.customStatusOut = newStatusOut === 'original' ? null : newStatusOut;
      }

      if (editingAttendanceIds.length === 1) {
        const targetId = editingAttendanceIds[0];
        await updateAttendance(targetId, updates);
        setAllAttendance(prev => prev.map(a => 
          a.id === targetId 
            ? { 
                ...a, 
                customStatusIn: newStatusIn === 'keep' ? a.customStatusIn : (newStatusIn === 'original' ? null : newStatusIn),
                customStatusOut: newStatusOut === 'keep' ? a.customStatusOut : (newStatusOut === 'original' ? null : newStatusOut)
              } 
            : a
        ));
      } else {
        await updateAttendanceBulk(editingAttendanceIds, updates);
        setAllAttendance(prev => prev.map(a => 
          editingAttendanceIds.includes(a.id)
            ? { 
                ...a, 
                customStatusIn: newStatusIn === 'keep' ? a.customStatusIn : (newStatusIn === 'original' ? null : newStatusIn),
                customStatusOut: newStatusOut === 'keep' ? a.customStatusOut : (newStatusOut === 'original' ? null : newStatusOut)
              } 
            : a
        ));
      }

      setIsEditDialogOpen(false);
      setSelectedIds([]);
      setEditingAttendanceIds([]);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal memperbarui status');
    } finally {
      setIsSavingStatus(false);
    }
  };

  // ── Handler Lihat Foto On-Demand (dengan localStorage Cache) ──────────────
  const handleViewPhoto = useCallback(async (attendanceId: string, type: 'in' | 'out', title: string) => {
    // 1. Cek cache lokal dulu
    const cached = getCachedPhoto(attendanceId, type);
    if (cached) {
      setPhotoModal({ attendanceId, type, title, url: cached, loading: false });
      return;
    }

    // 2. Jika belum ada di cache, fetch on-demand dari Supabase
    setPhotoModal({ attendanceId, type, title, url: null, loading: true });
    try {
      const photos = await getAttendancePhotos(attendanceId);
      const rawUrl = type === 'in' ? photos.checkInPhoto : photos.checkOutPhoto;
      
      // Tambah transformasi thumbnail ImageKit jika URL dari ImageKit
      let finalUrl = rawUrl;
      if (rawUrl && rawUrl.startsWith('https://ik.imagekit.io')) {
        finalUrl = `${rawUrl}?tr=w-300,h-300,q-70`;
      }

      // Simpan ke localStorage cache
      if (finalUrl) setCachedPhoto(attendanceId, type, finalUrl);
      
      setPhotoModal({ attendanceId, type, title, url: finalUrl, loading: false });
    } catch (err) {
      console.error('Gagal memuat foto:', err);
      setPhotoModal({ attendanceId, type, title, url: null, loading: false });
    }
  }, []);

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Catatan Absensi</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800/50 p-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                <Input 
                  type="date" 
                  value={selectedHistoryDate}
                  onChange={(e) => setSelectedHistoryDate(e.target.value)}
                  className="w-auto h-8 text-xs bg-white dark:bg-gray-900"
                />
                <Button 
                  onClick={handleFetchHistory} 
                  disabled={!selectedHistoryDate || isFetchingHistory}
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                >
                  {isFetchingHistory ? 'Memuat...' : 'Tampilkan Riwayat'}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  onClick={() => setIsMassAttendanceOpen(true)} 
                  size="sm" 
                  variant="outline"
                  className="h-8 text-xs cursor-pointer border-slate-200 hover:bg-slate-50"
                >
                  <Users className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
                  Absensi Massal
                </Button>
                <Button onClick={() => setIsMonthlyRecapOpen(true)} size="sm" className="bg-purple-600 hover:bg-purple-700 text-white h-8 text-xs cursor-pointer">
                  <FileText className="h-3.5 w-3.5 mr-1.5" />
                  Rekap Bulanan
                </Button>
              </div>
            </div>
          </div>

          {/* Recap Cards */}
          {!isLoading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
              <Card className="p-4 bg-blue-50/50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/50 flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-600 dark:text-blue-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium leading-none">Total Absen</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">{stats.total}</p>
                </div>
              </Card>

              <Card className="p-4 bg-green-50/50 dark:bg-green-950/20 border-green-100 dark:border-green-900/50 flex items-center gap-3">
                <div className="p-2 bg-green-100 dark:bg-green-950/50 rounded-lg text-green-600 dark:text-green-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium leading-none">Tepat Waktu</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">{stats.onTime}</p>
                </div>
              </Card>

              <Card className="p-4 bg-yellow-50/50 dark:bg-yellow-950/20 border-yellow-100 dark:border-yellow-900/50 flex items-center gap-3">
                <div className="p-2 bg-yellow-100 dark:bg-yellow-900/50 rounded-lg text-yellow-600 dark:text-yellow-400">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium leading-none">Terlambat</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">{stats.late}</p>
                </div>
              </Card>

              <Card className="p-4 bg-purple-50/50 dark:bg-purple-950/20 border-purple-100 dark:border-purple-900/50 flex items-center gap-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/50 rounded-lg text-purple-600 dark:text-purple-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium leading-none">Izin / Sakit</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">{stats.leave}</p>
                </div>
              </Card>

              <Card className="p-4 bg-red-50/50 dark:bg-red-950/20 border-red-100 dark:border-red-900/50 flex items-center gap-3 col-span-2 sm:col-span-1">
                <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-lg text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium leading-none">Alpa / Belum Out</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">{stats.absent + stats.noCheckout}</p>
                </div>
              </Card>
            </div>
          )}

          {/* Search and Filter */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Cari nama atau NIS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {/* Filter Status */}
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
                <SelectItem value="libur">Libur</SelectItem>
                <SelectItem value="pending_izin">Pending Izin</SelectItem>
                <SelectItem value="pending_sakit">Pending Sakit</SelectItem>
              </SelectContent>
            </Select>

            {/* Filter Rentang Waktu */}
            <Select value={filterRange} onValueChange={setFilterRange}>
              <SelectTrigger>
                <SelectValue placeholder="Rentang Waktu" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Waktu</SelectItem>
                <SelectItem value="1day">Hari Ini</SelectItem>
                <SelectItem value="1week">1 Minggu Terakhir</SelectItem>
                <SelectItem value="1month">1 Bulan Terakhir</SelectItem>
              </SelectContent>
            </Select>

            {/* Filter Guru Pembimbing */}
            <Select value={filterSupervisor} onValueChange={setFilterSupervisor}>
              <SelectTrigger>
                <SelectValue placeholder="Guru Pembimbing" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Pembimbing</SelectItem>
                <SelectItem value="none">Tanpa Pembimbing</SelectItem>
                {supervisors.map((sup) => (
                  <SelectItem key={sup.id} value={sup.id}>
                    {sup.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Action Bulk Edit (Khusus Super Admin) */}
        {isSuperAdmin && selectedIds.length > 0 && (
          <div className="flex items-center justify-between p-3 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50 rounded-lg mb-4 animate-in fade-in">
            <span className="text-sm text-blue-800 dark:text-blue-300 font-medium">
              {selectedIds.length} baris absensi terpilih
            </span>
            <Button
              size="sm"
              onClick={() => {
                setEditingAttendanceIds(selectedIds);
                setNewStatusIn('keep');
                setNewStatusOut('keep');
                setIsEditDialogOpen(true);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-8 cursor-pointer"
            >
              Edit Status Massal
            </Button>
          </div>
        )}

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
                  {isSuperAdmin && (
                    <th className="py-3 px-4 text-left w-10">
                      <input
                        type="checkbox"
                        checked={
                          filteredRecords.filter(r => r.status !== 'absent' && r.checkInTime).length > 0 &&
                          filteredRecords.filter(r => r.status !== 'absent' && r.checkInTime).every(r => selectedIds.includes(r.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            const validIds = filteredRecords
                              .filter(r => r.status !== 'absent' && r.checkInTime)
                              .map(r => r.id);
                            setSelectedIds(validIds);
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                        className="rounded border-gray-300 dark:border-gray-750 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                      />
                    </th>
                  )}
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
                  const canEdit = record.status !== 'absent' && record.checkInTime;

                  return (
                    <tr key={record.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      {isSuperAdmin && (
                        <td className="py-3 px-4">
                          {canEdit ? (
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(record.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedIds(prev => [...prev, record.id]);
                                } else {
                                  setSelectedIds(prev => prev.filter(id => id !== record.id));
                                }
                              }}
                              className="rounded border-gray-300 dark:border-gray-750 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                            />
                          ) : (
                            <input type="checkbox" disabled className="opacity-30 cursor-not-allowed h-4 w-4" />
                          )}
                        </td>
                      )}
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
                        <div className="flex gap-1">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-[10px] px-2 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900/50 dark:text-blue-400 dark:hover:bg-blue-900/20 cursor-pointer"
                            onClick={() => handleViewPhoto(record.id, 'in', `Foto Masuk - ${student?.fullName}`)}
                          >
                            <Camera className="h-3 w-3 mr-1" />
                            Masuk
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-[10px] px-2 border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-900/50 dark:text-orange-400 dark:hover:bg-orange-900/20 cursor-pointer"
                            onClick={() => handleViewPhoto(record.id, 'out', `Foto Pulang - ${student?.fullName}`)}
                          >
                            <Camera className="h-3 w-3 mr-1" />
                            Pulang
                          </Button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {(() => {
                           const isLibur = record.status === 'libur' || (record.status === 'absent' && record.reason?.toLowerCase().includes('libur'));
                           const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status) || isLibur;
                           const statusToUse = isLeave ? record.status : (record.customStatusIn || getDetailedCheckInStatus(record.checkInTime));
                           return (
                             <Badge className={STATUS_COLORS[statusToUse as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-800'}>
                               {(CHECK_IN_STATUS_LABEL as any)[statusToUse] || statusToUse}
                             </Badge>
                           );
                        })()}
                      </td>
                      <td className="py-3 px-4">
                        {(() => {
                           const isLiburOut = record.status === 'libur' || (record.status === 'absent' && record.reason?.toLowerCase().includes('libur'));
                           const isLeaveOut = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status) || isLiburOut;
                           const statusOutToUse = isLeaveOut ? record.status : (record.customStatusOut || getDetailedCheckOutStatus(record.checkOutTime));
                           return (
                             <Badge className={STATUS_COLORS[statusOutToUse as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-800'}>
                               {(CHECK_OUT_STATUS_LABEL as any)[statusOutToUse] || 'Belum Out'}
                             </Badge>
                           );
                        })()}
                      </td>
                      <td className="py-3 px-4">
                        {record.reason && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 truncate max-w-[150px]" title={record.reason}>
                            "{record.reason}"
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 items-center">
                          {record.status === 'pending_izin' || record.status === 'pending_sakit' ? (
                            <div className="flex items-center gap-2">
                              <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white cursor-pointer" onClick={() => handleApprove(record.id, record.status)}>Setuju</Button>
                              <Button size="sm" variant="destructive" className="h-7 text-xs cursor-pointer" onClick={() => handleReject(record.id)}>Tolak</Button>
                            </div>
                          ) : record.reason ? (
                            <span className="text-xs text-gray-400 dark:text-gray-500">Telah Disetujui / Otomatis</span>
                          ) : null}

                          {isSuperAdmin && canEdit && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 cursor-pointer"
                              onClick={() => {
                                setEditingAttendanceIds([record.id]);
                                setNewStatusIn(record.customStatusIn || 'keep');
                                setNewStatusOut(record.customStatusOut || 'keep');
                                setIsEditDialogOpen(true);
                              }}
                            >
                              Edit Status
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Edit Status Dialog (Khusus Super Admin) */}
        <Dialog open={isEditDialogOpen} onOpenChange={(open) => !open && setIsEditDialogOpen(false)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Status Kehadiran</DialogTitle>
              <DialogDescription>
                {editingAttendanceIds.length > 1
                  ? `Mengubah status untuk ${editingAttendanceIds.length} siswa terpilih secara massal`
                  : 'Ubah manual status absensi terpilih'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="status-in">Status Masuk</Label>
                <Select value={newStatusIn} onValueChange={setNewStatusIn}>
                  <SelectTrigger id="status-in">
                    <SelectValue placeholder="Pilih status masuk..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">Pertahankan Status Saat Ini</SelectItem>
                    <SelectItem value="original">Kembalikan ke Kalkulasi Sistem</SelectItem>
                    <SelectItem value="on_time">Tepat Waktu</SelectItem>
                    <SelectItem value="late">Terlambat</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status-out">Status Keluar</Label>
                <Select value={newStatusOut} onValueChange={setNewStatusOut}>
                  <SelectTrigger id="status-out">
                    <SelectValue placeholder="Pilih status keluar..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">Pertahankan Status Saat Ini</SelectItem>
                    <SelectItem value="original">Kembalikan ke Kalkulasi Sistem</SelectItem>
                    <SelectItem value="on_time">Tepat Waktu</SelectItem>
                    <SelectItem value="late">Terlambat Checkout</SelectItem>
                    <SelectItem value="early">Pulang Awal</SelectItem>
                    <SelectItem value="no_checkout">Belum Checkout</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} disabled={isSavingStatus} className="cursor-pointer">
                Batal
              </Button>
              <Button onClick={handleSaveStatus} disabled={isSavingStatus} className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
                {isSavingStatus ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Photo View Dialog (On-Demand + localStorage Cache) */}
        <Dialog open={!!photoModal} onOpenChange={(open) => !open && setPhotoModal(null)}>
          <DialogContent className="max-w-md sm:max-w-lg overflow-hidden p-0 border-none bg-transparent shadow-none">
            <DialogTitle className="sr-only">{photoModal?.title}</DialogTitle>
            <div className="bg-white dark:bg-gray-900 rounded-lg overflow-hidden shadow-2xl border dark:border-gray-800">
              <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{photoModal?.title}</h3>
              </div>
              <div className="p-2 min-h-[200px] flex items-center justify-center">
                {photoModal?.loading ? (
                  <div className="flex flex-col items-center gap-3 py-12">
                    <Spinner className="h-8 w-8" />
                    <p className="text-sm text-gray-500">Memuat foto...</p>
                  </div>
                ) : photoModal?.url ? (
                  <Image 
                    src={photoModal.url} 
                    alt="Potret Absensi" 
                    width={600} 
                    height={800} 
                    className="rounded-md w-full h-auto max-h-[70vh] object-contain"
                    unoptimized
                  />
                ) : (
                  <p className="text-center text-gray-400 dark:text-gray-600 py-12">Foto tidak tersedia</p>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Monthly Recap Dialog */}
        <MonthlyRecapDialog 
          isOpen={isMonthlyRecapOpen} 
          onClose={() => setIsMonthlyRecapOpen(false)} 
        />

        {/* Mass Attendance Dialog */}
        <MassAttendanceDialog
          isOpen={isMassAttendanceOpen}
          onClose={() => setIsMassAttendanceOpen(false)}
          onSuccess={() => {
            // Refresh data on success
            const todayStr = getLocalDateString(new Date());
            getAttendanceByDate(selectedHistoryDate || todayStr).then(setAllAttendance);
          }}
          students={students}
          isSuperAdmin={isSuperAdmin}
          adminId={user?.id}
          supervisorsMap={supervisorsMap}
        />
      </div>
    </Card>
  );
}
